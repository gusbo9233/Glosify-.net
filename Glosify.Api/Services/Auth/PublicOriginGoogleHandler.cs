using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authentication.OAuth;
using Microsoft.Extensions.Options;

namespace Glosify.Services.Auth;

internal sealed class GooglePublicOrigin
{
    public GooglePublicOrigin(string origin)
    {
        if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri)
            || !uri.IsWellFormedOriginalString() || uri.Scheme != Uri.UriSchemeHttps
            || uri.UserInfo.Length != 0 || uri.AbsolutePath != "/" || uri.Query.Length != 0 || uri.Fragment.Length != 0)
            throw new InvalidOperationException("Authentication:Google:PublicOrigin must be an HTTPS origin without a path, credentials, query or fragment.");

        Value = uri.GetLeftPart(UriPartial.Authority);
    }

    public string Value { get; }
}

// An external rewrite preserves browser cookies but sends the API's own Host.
// Google needs the same public redirect_uri in both halves of the exchange.
// Leave the request host and the framework's state, correlation and PKCE handling intact.
internal sealed class PublicOriginGoogleHandler(
    IOptionsMonitor<GoogleOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    GooglePublicOrigin origin) : GoogleHandler(options, logger, encoder)
{
    private string CallbackUri => origin.Value + Options.CallbackPath;

    protected override string BuildChallengeUrl(AuthenticationProperties properties, string redirectUri) =>
        base.BuildChallengeUrl(properties, CallbackUri);

    protected override Task<OAuthTokenResponse> ExchangeCodeAsync(OAuthCodeExchangeContext context) =>
        base.ExchangeCodeAsync(new OAuthCodeExchangeContext(context.Properties, context.Code, CallbackUri));
}
