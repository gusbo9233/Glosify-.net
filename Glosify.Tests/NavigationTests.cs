using AngleSharp.Html.Dom;
using AngleSharp.Html.Parser;
using Glosify.Services.Ai;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit;

namespace Glosify.Tests;

public class NavigationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public NavigationTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    private HttpClient CreateClient() => _factory.CreateClient(new WebApplicationFactoryClientOptions
    {
        AllowAutoRedirect = false
    });

    private WebApplicationFactory<Program> CreateFactoryWithTrialGrant(int credits) =>
        _factory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, configuration) =>
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["AiUsage:TrialGrantCredits"] = credits.ToString(System.Globalization.CultureInfo.InvariantCulture),
            })));

    [Theory]
    [InlineData("/Account/ForgotPassword")]
    [InlineData("/login")]
    [InlineData("/Account/Login")]
    [InlineData("/Account/Register")]
    public async Task Get_AnonymousRoute_ReturnsHtml(string url)
    {
        var client = CreateClient();

        var response = await client.GetAsync(url);

        response.EnsureSuccessStatusCode();
        Assert.Equal("text/html; charset=utf-8", response.Content.Headers.ContentType?.ToString());
    }

    [Fact]
    public async Task PublicAuthPagesExposeTheStoreDisclosuresAndWorkingLinks()
    {
        var client = CreateClient();
        var login = await (await client.GetAsync("/login")).Content.ReadAsStringAsync();
        var register = await (await client.GetAsync("/Account/Register?returnUrl=%2Fextension%2Fconnect%3Fstate%3Dtest")).Content.ReadAsStringAsync();
        Assert.Contains("receive 100 credits once when you sign in with Google or Microsoft", login);
        Assert.Contains("Password accounts do not receive automatic trial credits", login);
        Assert.Contains("100-credit trial", register);
        Assert.Contains("returnUrl=%2Fextension%2Fconnect%3Fstate%3Dtest", register);
        Assert.DoesNotContain("href=\"#\"", login);
        Assert.DoesNotContain("href=\"#\"", register);
        foreach (var markup in new[] { login, register })
        {
            var document = new HtmlParser().ParseDocument(markup);
            foreach (var documentPath in new[] { "/privacy", "/terms", "/support" })
                Assert.NotNull(document.QuerySelector($"a[href='{documentPath}']"));
        }
    }

    [Fact]
    public void TrialGrantDefaultsAndShippedConfigurationAre100Credits()
    {
        var configured = _factory.Services.GetRequiredService<IOptions<AiUsageOptions>>().Value;

        Assert.Equal(100, new AiUsageOptions().TrialGrantCredits);
        Assert.Equal(100, configured.TrialGrantCredits);
    }

    [Fact]
    public async Task TrialGrantConfigurationControlsEveryPublicTrialDisclosure()
    {
        using var factory = CreateFactoryWithTrialGrant(321);
        var client = factory.CreateClient();

        Assert.Equal(
            321,
            factory.Services.GetRequiredService<IOptions<AiUsageOptions>>().Value.TrialGrantCredits);

        var login = await (await client.GetAsync("/login")).Content.ReadAsStringAsync();
        var register = await (await client.GetAsync("/Account/Register")).Content.ReadAsStringAsync();
        Assert.Contains("receive 321 credits once", login);
        Assert.Contains("321-credit trial", register);
        Assert.Equal(321, (await client.SessionAsync()).Contact.TrialGrantCredits);
    }

    [Fact]
    public async Task Anonymous_session_supplies_preferences_without_any_privileged_actions()
    {
        var session = await CreateClient().SessionAsync();
        Assert.Null(session.UserId);
        Assert.Null(session.Email);
        Assert.False(session.IsAdmin);
        Assert.False(session.GameEnabled);
        Assert.False(session.AvatarEnabled);
        Assert.False(session.PaymentsEnabled);
        Assert.Equal(12, session.Cultures.Count);
    }

    [Theory]
    [InlineData("/Identity/Account/Manage")]
    [InlineData("/Identity/Account/Manage/ChangePassword")]
    public async Task Get_AuthorizedRoute_RedirectsToLoginWhenAnonymous(string url)
    {
        var client = CreateClient();

        var response = await client.GetAsync(url);

        Assert.Equal(System.Net.HttpStatusCode.Redirect, response.StatusCode);
        var location = response.Headers.Location ?? throw new Xunit.Sdk.XunitException("No redirect location");
        var path = location.IsAbsoluteUri ? location.AbsolutePath : location.OriginalString.Split('?')[0];
        var query = location.IsAbsoluteUri ? location.Query : (location.OriginalString.Contains('?') ? location.OriginalString[location.OriginalString.IndexOf('?')..] : string.Empty);
        Assert.Equal("/login", path, ignoreCase: true);
        Assert.Contains("ReturnUrl", query, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Login_RendersFormBoundToLoginViewModel()
    {
        var client = CreateClient();

        var document = await GetDocumentAsync(client, "/login");

        var form = document.QuerySelector("form[method='post']") as IHtmlFormElement;
        Assert.NotNull(form);

        var action = form!.GetAttribute("action") ?? string.Empty;
        // The named "login" route maps `/login` to AccountController.Login, so the URL helper
        // should emit a path that resolves to the same place — either `/login` or `/Account/Login`.
        Assert.True(
            action.Contains("/login", StringComparison.OrdinalIgnoreCase)
            || action.Contains("/Account/Login", StringComparison.OrdinalIgnoreCase),
            $"Login form action does not point at the login endpoint: '{action}'");
        Assert.NotNull(document.QuerySelector("input[name='Email']"));
        Assert.NotNull(document.QuerySelector("input[name='Password']"));
        Assert.NotNull(document.QuerySelector("input[name='__RequestVerificationToken']"));
    }

    [Fact]
    public async Task Login_WithExternalLoginError_RendersUsefulMessage()
    {
        var client = CreateClient();

        var document = await GetDocumentAsync(client, "/login?externalLoginError=Google");

        Assert.Contains(
            "Google login failed. Check the local Google OAuth client ID and client secret, then try again.",
            document.Body?.TextContent ?? string.Empty);
    }

    [Fact]
    public async Task Login_AllowsConfiguredExternalLoginFormActionOriginInCsp()
    {
        var client = CreateClient();

        var response = await client.GetAsync("/login");

        response.EnsureSuccessStatusCode();
        var csp = Assert.Single(response.Headers.GetValues("Content-Security-Policy"));
        Assert.Contains(
            "form-action 'self' https://glosify-app.azurewebsites.net",
            csp);
        Assert.Contains("https://accounts.google.com", csp);
        Assert.Contains("https://login.microsoftonline.com", csp);
        var formAction = csp
            .Split(';')
            .Select(directive => directive.Trim())
            .Single(directive => directive.StartsWith("form-action ", StringComparison.Ordinal));
        var formActionSources = formAction.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        Assert.Contains("https://checkout.stripe.com", formActionSources);
    }

    [Fact]
    public async Task ResponsesKeepTtsObjectUrlsButRemoveRetiredBrowserCapabilities()
    {
        var client = CreateClient();

        var response = await client.GetAsync("/login");

        response.EnsureSuccessStatusCode();
        var csp = Assert.Single(response.Headers.GetValues("Content-Security-Policy"));
        Assert.Contains("media-src 'self' blob:", csp);
        Assert.Contains("connect-src 'self';", csp);
        Assert.Contains("worker-src 'self';", csp);
        Assert.DoesNotContain("jsdelivr", csp, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("fonts.googleapis.com", csp, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("fonts.gstatic.com", csp, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("communication.azure.com", csp, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("speech.microsoft.com", csp, StringComparison.OrdinalIgnoreCase);

        var permissions = Assert.Single(response.Headers.GetValues("Permissions-Policy"));
        Assert.Contains("microphone=()", permissions);
        Assert.Contains("camera=()", permissions);
    }

    [Theory]
    [InlineData("/api/web/session")]
    [InlineData("/auth.js")]
    [InlineData("/login")]
    public async Task Identity_and_API_do_not_require_WebAssembly(string path)
    {
        var response = await CreateClient().GetAsync(path);
        response.EnsureSuccessStatusCode();
        var csp = Assert.Single(response.Headers.GetValues("Content-Security-Policy"));
        Assert.DoesNotContain("'unsafe-eval'", csp);
        Assert.DoesNotContain("'wasm-unsafe-eval'", csp);
        Assert.Contains("script-src 'self';", csp);
        Assert.Contains("worker-src 'self';", csp);
    }

    [Fact]
    public async Task Api_does_not_serve_or_authorize_the_web_apps_decoder()
    {
        var response = await CreateClient().GetAsync("/js/avatar/meshopt.worker.js");
        Assert.Equal(System.Net.HttpStatusCode.Found, response.StatusCode);
        var csp = Assert.Single(response.Headers.GetValues("Content-Security-Policy"));
        Assert.DoesNotContain("'wasm-unsafe-eval'", csp);
        Assert.Contains("script-src 'self';", csp);
    }

    [Fact]
    public async Task Post_WithoutAntiForgeryToken_IsRejected()
    {
        var client = CreateClient();

        var content = new FormUrlEncodedContent(new[]
        {
            new KeyValuePair<string, string>("Email", "user@example.test"),
            new KeyValuePair<string, string>("Password", "irrelevant")
        });

        var response = await client.PostAsync("/Account/Login", content);

        Assert.Equal(System.Net.HttpStatusCode.BadRequest, response.StatusCode);
    }

    private static async Task<AngleSharp.Dom.IDocument> GetDocumentAsync(HttpClient client, string url)
    {
        var response = await client.GetAsync(url);
        response.EnsureSuccessStatusCode();
        var html = await response.Content.ReadAsStringAsync();
        var parser = new HtmlParser();
        return await parser.ParseDocumentAsync(html);
    }
}
