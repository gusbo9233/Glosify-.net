using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using AngleSharp.Html.Parser;
using Glosify.Data;
using Glosify.Models.Entities;
using Glosify.Services.Auth;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Glosify.Tests;

public sealed class ExternalSignInSecurityTests
{
    private const string Email = "external-signin@example.test";
    private const string ProviderKey = "external-signin-provider-key";
    private const string ReturnUrl = "/Identity/Account/Manage";
    private static readonly string Verifier = new('a', 43);

    [Theory]
    [InlineData("http://web.example.test")]
    [InlineData("https://name@web.example.test")]
    [InlineData("https://web.example.test/signin-google")]
    [InlineData("https://web.example.test/?query")]
    [InlineData("https://web.example.test/#fragment")]
    [InlineData("//web.example.test")]
    public void GooglePublicOriginRequiresABareHttpsOrigin(string origin) =>
        Assert.Throws<InvalidOperationException>(() => new GooglePublicOrigin(origin));

    [Theory]
    [InlineData("", "https://localhost/signin-google")]
    [InlineData("https://web.example.test/", "https://web.example.test/signin-google")]
    public async Task GoogleUsesTheSameBrowserCallbackForChallengeAndTokenExchange(string origin, string callback)
    {
        using var provider = new TestGoogleBackchannel();
        using var factory = CreateFactory().WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Authentication:Google:ClientId", "browser-test");
            builder.UseSetting("Authentication:Google:ClientSecret", "test-only");
            builder.UseSetting("Authentication:Google:PublicOrigin", origin);
            builder.ConfigureTestServices(services =>
                services.Configure<GoogleOptions>(GoogleDefaults.AuthenticationScheme,
                    options => options.BackchannelHttpHandler = provider));
        });
        using var client = CreateClient(factory);
        client.DefaultRequestHeaders.Add("X-Forwarded-Host", "other.example.test");
        var login = new HtmlParser().ParseDocument(await client.GetStringAsync("/login"));
        var form = login.QuerySelector("input[name=provider][value=Google]")!.Closest("form")!;
        var proof = form.QuerySelector("input[name=__RequestVerificationToken]")!.GetAttribute("value")!;
        using var challenge = await client.PostAsync(form.GetAttribute("action"), new FormUrlEncodedContent(
            new Dictionary<string, string>
            {
                ["provider"] = "Google", ["returnUrl"] = ReturnUrl, ["__RequestVerificationToken"] = proof,
            }));
        Assert.Equal(HttpStatusCode.Redirect, challenge.StatusCode);
        var location = challenge.Headers.Location!;
        Assert.Equal("accounts.google.com", location.Host);
        var parameters = QueryHelpers.ParseQuery(location.Query);
        Assert.Equal(callback, parameters["redirect_uri"].ToString());
        Assert.False(string.IsNullOrWhiteSpace(parameters["state"]));

        var path = QueryHelpers.AddQueryString("/signin-google?code=test-code", "state", parameters["state"].ToString());
        // A separate browser has no correlation cookie and must never reach the token endpoint.
        using var uncorrelated = CreateClient(factory);
        using var denied = await uncorrelated.GetAsync(path);
        Assert.StartsWith("/login?externalLoginError=Google", denied.Headers.Location!.OriginalString);
        Assert.Null(provider.Callback);
        AssertNoApplicationCookie(factory, denied);

        // The frontend forwards the callback to the API while the original browser keeps its cookie.
        using var exchange = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.Redirect, exchange.StatusCode);
        Assert.Equal(callback, provider.Callback);
        Assert.StartsWith("/Account/ExternalLoginCallback", exchange.Headers.Location!.OriginalString);
        using var signIn = await client.GetAsync(exchange.Headers.Location);
        Assert.Equal(HttpStatusCode.Redirect, signIn.StatusCode);
        Assert.Equal(ReturnUrl, signIn.Headers.Location!.OriginalString);
        var session = await client.GetFromJsonAsync<JsonElement>("/api/web/session");
        Assert.False(string.IsNullOrEmpty(session.GetProperty("userId").GetString()));
    }

    private sealed class TestGoogleBackchannel : HttpMessageHandler
    {
        public string? Callback { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            if (request.Method == HttpMethod.Post)
            {
                var body = QueryHelpers.ParseQuery(await request.Content!.ReadAsStringAsync(ct));
                Callback = body["redirect_uri"].ToString();
                return new(HttpStatusCode.OK) { Content = JsonContent.Create(new { access_token = "test-token", token_type = "Bearer" }) };
            }

            return new(HttpStatusCode.OK) { Content = JsonContent.Create(new { id = ProviderKey, email = Email, verified_email = true }) };
        }
    }

    [Theory]
    [InlineData("locked", true)]
    [InlineData("locked", false)]
    [InlineData("unconfirmed", true)]
    [InlineData("unconfirmed", false)]
    [InlineData("twofactor", true)]
    [InlineData("twofactor", false)]
    public async Task WebCallback_DoesNotBypassAccountRestrictions(string restriction, bool linked)
    {
        using var factory = CreateFactory(requireConfirmation: restriction == "unconfirmed");
        await CreateUserAsync(factory, linked, restriction);
        using var client = CreateClient(factory);
        AddExternalCookie(factory, client);

        var response = await client.GetAsync($"/Account/ExternalLoginCallback?returnUrl={ReturnUrl}");

        AssertNoApplicationCookie(factory, response);
        if (restriction == "twofactor" && linked)
        {
            Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
            Assert.StartsWith("/Identity/Account/LoginWith2fa?", response.Headers.Location?.OriginalString);
            var query = QueryHelpers.ParseQuery(response.Headers.Location!.OriginalString.Split('?', 2)[1]);
            Assert.Equal(ReturnUrl, query["returnUrl"]);
            var twoFactorPage = await client.GetAsync(response.Headers.Location);
            twoFactorPage.EnsureSuccessStatusCode();
            Assert.Contains("Input.TwoFactorCode", await twoFactorPage.Content.ReadAsStringAsync());
        }
        else
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Contains("auth-error", await response.Content.ReadAsStringAsync());
        }

        client.DefaultRequestHeaders.Remove("Cookie");
        var protectedPage = await client.GetAsync(ReturnUrl);
        Assert.Equal(HttpStatusCode.Redirect, protectedPage.StatusCode);
        Assert.StartsWith("/login?", protectedPage.Headers.Location?.PathAndQuery);
    }

    [Fact]
    public async Task WebCallback_SecondFactorCanCompleteBeforeProtectedAccess()
    {
        using var factory = CreateFactory();
        var userId = await CreateUserAsync(factory, linked: true, "twofactor");
        string recoveryCode;
        using (var scope = factory.Services.CreateScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = await users.FindByIdAsync(userId);
            recoveryCode = Assert.Single((await users.GenerateNewTwoFactorRecoveryCodesAsync(user!, 1))!);
        }
        using var client = CreateClient(factory);
        AddExternalCookie(factory, client);
        var callback = await client.GetAsync($"/Account/ExternalLoginCallback?returnUrl={ReturnUrl}");
        AssertNoApplicationCookie(factory, callback);
        client.DefaultRequestHeaders.Remove("Cookie");
        var recoveryPath = $"/Identity/Account/LoginWithRecoveryCode?returnUrl={ReturnUrl}";
        var page = await client.GetStringAsync(recoveryPath);
        var document = new HtmlParser().ParseDocument(page);
        var antiforgery = document.QuerySelector("input[name='__RequestVerificationToken']")!.GetAttribute("value")!;

        var response = await client.PostAsync(recoveryPath, new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["Input.RecoveryCode"] = recoveryCode,
            ["__RequestVerificationToken"] = antiforgery,
        }));

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal(ReturnUrl, response.Headers.Location?.OriginalString);
        var protectedPage = await client.GetAsync(ReturnUrl);
        protectedPage.EnsureSuccessStatusCode();
        Assert.Contains(Email, await protectedPage.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData("existing")]
    [InlineData("new")]
    public async Task WebCallback_UnrestrictedAccountsStillSignIn(string account)
    {
        using var factory = CreateFactory();
        if (account != "new")
            await CreateUserAsync(factory, linked: account == "existing");
        using var client = CreateClient(factory);
        AddExternalCookie(factory, client);

        var response = await client.GetAsync($"/Account/ExternalLoginCallback?returnUrl={ReturnUrl}");

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal(ReturnUrl, response.Headers.Location?.OriginalString);
        client.DefaultRequestHeaders.Remove("Cookie");
        var protectedPage = await client.GetAsync(ReturnUrl);
        protectedPage.EnsureSuccessStatusCode();
        Assert.Contains(Email, await protectedPage.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task UnlinkedGoogleEmailCannotTakeOverExistingAccount(bool mobile)
    {
        using var factory = CreateFactory();
        var userId = await CreateUserAsync(factory, linked: false);
        using var client = CreateClient(factory);
        AddExternalCookie(factory, client);

        var response = await client.GetAsync(mobile
            ? "/api/auth/external/google/callback" : "/Account/ExternalLoginCallback");

        if (mobile)
        {
            var query = QueryHelpers.ParseQuery(response.Headers.Location!.Query);
            Assert.Contains("originally used", query["error"].ToString());
            Assert.False(query.ContainsKey("code"));
        }
        else
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Contains("auth-error", await response.Content.ReadAsStringAsync());
        }
        AssertNoApplicationCookie(factory, response);
        client.DefaultRequestHeaders.Remove("Cookie");
        Assert.Equal(HttpStatusCode.Redirect, (await client.GetAsync(ReturnUrl)).StatusCode);
        using var scope = factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        Assert.Empty(await users.GetLoginsAsync((await users.FindByIdAsync(userId))!));
    }

    [Theory]
    [InlineData("locked")]
    [InlineData("unconfirmed")]
    [InlineData(null)]
    [InlineData("twofactor")]
    public async Task ExtensionExchange_RechecksRestrictionsAndPreservesCompletedBrowserAuthentication(string? restriction)
    {
        const string redirectUri = "https://abcdefghijklmnop.chromiumapp.org/glosify";
        using var factory = CreateFactory(requireConfirmation: true);
        var userId = await CreateUserAsync(factory, linked: true, restriction == "twofactor" ? restriction : null);
        string code;
        using (var scope = factory.Services.CreateScope())
        {
            // This code represents a completed browser login, including its second factor.
            var codes = scope.ServiceProvider.GetRequiredService<IExtensionAuthorizationCodeStore>();
            code = codes.Create(userId, redirectUri, Pkce.CreateChallenge(Verifier));
            if (restriction is "locked" or "unconfirmed")
            {
                var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
                await RestrictAsync(users, (await users.FindByIdAsync(userId))!, restriction);
            }
        }
        using var client = CreateClient(factory);

        var response = await client.PostAsJsonAsync("/api/extension-auth/exchange",
            new { code, redirectUri, codeVerifier = Verifier });

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        if (restriction is "locked" or "unconfirmed")
        {
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
            Assert.Equal("unauthorized", json.RootElement.GetProperty("code").GetString());
            Assert.False(json.RootElement.TryGetProperty("accessToken", out _));
        }
        else
        {
            response.EnsureSuccessStatusCode();
            Assert.NotEmpty(json.RootElement.GetProperty("refreshToken").GetString()!);
            client.DefaultRequestHeaders.Authorization = new("Bearer", json.RootElement.GetProperty("accessToken").GetString());
            Assert.Equal(Email, (await client.GetFromJsonAsync<JsonElement>("/api/me")).GetProperty("email").GetString());
        }
        Assert.True(response.Headers.CacheControl?.NoStore);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task MobileSignupDenialReturnsToAppWithRetryMetadata(bool killSwitch)
    {
        using var factory = CreateFactory(signupsEnabled: !killSwitch);
        if (!killSwitch)
        {
            using var scope = factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<GlosifyContext>();
            var day = new DateTimeOffset(DateTime.UtcNow.Date, TimeSpan.Zero);
            db.Add(new Glosify.Services.Abuse.SignupBucket { Id = "day:" + day.ToUnixTimeSeconds(), Count = 200, ExpiresAt = day.AddDays(1) });
            await db.SaveChangesAsync();
        }
        using var client = CreateClient(factory);
        AddExternalCookie(factory, client);
        using var response = await client.GetAsync("/api/auth/external/google/callback");
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("glosify", response.Headers.Location?.Scheme);
        var query = QueryHelpers.ParseQuery(response.Headers.Location!.Query);
        Assert.NotEmpty(query["error"].ToString());
        Assert.False(query.ContainsKey("code"));
        Assert.True(response.Headers.RetryAfter?.Delta > TimeSpan.Zero);
        Assert.Equal(((long)response.Headers.RetryAfter!.Delta!.Value.TotalSeconds).ToString(), query["retryAfter"]);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var verify = factory.Services.CreateScope();
        Assert.Empty(await verify.ServiceProvider.GetRequiredService<GlosifyContext>().Users.ToListAsync());
        AssertNoApplicationCookie(factory, response);
    }

    [Theory]
    [InlineData("locked")]
    [InlineData("unconfirmed")]
    [InlineData("twofactor")]
    public async Task MobileCallback_DoesNotIssueCodesForRestrictedAccounts(string restriction)
    {
        using var factory = CreateFactory(requireConfirmation: restriction == "unconfirmed");
        await CreateUserAsync(factory, linked: true, restriction);
        using var client = CreateClient(factory);
        AddExternalCookie(factory, client);

        var response = await client.GetAsync("/api/auth/external/google/callback");

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("glosify", response.Headers.Location?.Scheme);
        var query = QueryHelpers.ParseQuery(response.Headers.Location!.Query);
        Assert.True(query.ContainsKey("error"));
        Assert.False(query.ContainsKey("code"));
        AssertNoApplicationCookie(factory, response);
    }

    [Theory]
    [InlineData("locked")]
    [InlineData("unconfirmed")]
    [InlineData("twofactor")]
    public async Task MobileExchange_RechecksRestrictionsChangedAfterCodeIssuance(string restriction)
    {
        using var factory = CreateFactory(requireConfirmation: restriction == "unconfirmed");
        var userId = await CreateUserAsync(factory, linked: true);
        using var client = CreateClient(factory);
        AddExternalCookie(factory, client);
        var callback = await client.GetAsync("/api/auth/external/google/callback");
        var code = QueryHelpers.ParseQuery(callback.Headers.Location!.Query)["code"].ToString();
        Assert.NotEmpty(code);
        client.DefaultRequestHeaders.Remove("Cookie");
        using (var scope = factory.Services.CreateScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = await users.FindByIdAsync(userId);
            await RestrictAsync(users, user!, restriction);
        }

        var response = await client.PostAsJsonAsync("/api/auth/external/exchange", new { code, codeVerifier = Verifier });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("unauthorized", json.RootElement.GetProperty("code").GetString());
        Assert.False(json.RootElement.TryGetProperty("accessToken", out _));
        AssertNoApplicationCookie(factory, response);
    }

    [Fact]
    public async Task MobileExchange_UnrestrictedAccountStillReceivesUsableBearerTokens()
    {
        using var factory = CreateFactory();
        await CreateUserAsync(factory, linked: true);
        using var client = CreateClient(factory);
        AddExternalCookie(factory, client);
        var callback = await client.GetAsync("/api/auth/external/google/callback");
        var code = QueryHelpers.ParseQuery(callback.Headers.Location!.Query)["code"].ToString();
        Assert.NotEmpty(code);
        client.DefaultRequestHeaders.Remove("Cookie");

        var response = await client.PostAsJsonAsync("/api/auth/external/exchange", new { code, codeVerifier = Verifier });

        response.EnsureSuccessStatusCode();
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.False(string.IsNullOrWhiteSpace(json.RootElement.GetProperty("refreshToken").GetString()));
        client.DefaultRequestHeaders.Authorization = new("Bearer", json.RootElement.GetProperty("accessToken").GetString());
        var profile = await client.GetFromJsonAsync<JsonElement>("/api/me");
        Assert.Equal(Email, profile.GetProperty("email").GetString());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("twofactor")]
    [InlineData("locked")]
    public async Task DialogPasswordLogin_PreservesIdentityRestrictions(string? restriction)
    {
        using var factory = CreateFactory();
        await CreateUserAsync(factory, linked: false, restriction);
        using var client = CreateClient(factory);
        var page = await client.GetStringAsync("/login?dialog=true&returnUrl=/Books");
        var token = new HtmlParser().ParseDocument(page).QuerySelector("input[name='__RequestVerificationToken']")!.GetAttribute("value")!;
        var response = await client.PostAsync("/login?dialog=true&returnUrl=/Books", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["Email"] = Email, ["Password"] = "ExternalSignIn1!", ["__RequestVerificationToken"] = token
        }));
        response.EnsureSuccessStatusCode();
        if (restriction == "locked")
        {
            Assert.Contains("auth-error", await response.Content.ReadAsStringAsync());
            AssertNoApplicationCookie(factory, response);
        }
        else
        {
            var json = await response.Content.ReadFromJsonAsync<JsonElement>();
            var redirect = json.GetProperty("redirectUrl").GetString();
            if (restriction == "twofactor")
            {
                Assert.StartsWith("/Identity/Account/LoginWith2fa?", redirect);
                AssertNoApplicationCookie(factory, response);
            }
            else
            {
                Assert.Equal("/Books", redirect);
                Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(ReturnUrl)).StatusCode);
            }
        }
    }

    private static WebApplicationFactory<Program> CreateFactory(bool requireConfirmation = false, bool signupsEnabled = true)
    {
        var databaseName = Guid.NewGuid().ToString("N");
        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<DbContextOptions<GlosifyContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<GlosifyContext>>();
                services.AddDbContext<GlosifyContext>(options => options.UseInMemoryDatabase(databaseName));
                services.Configure<IdentityOptions>(options => options.SignIn.RequireConfirmedAccount = requireConfirmation);
                services.Configure<ExtensionAuthOptions>(options =>
                    options.AllowedRedirectUris = ["https://abcdefghijklmnop.chromiumapp.org/glosify"]);
                services.Configure<Glosify.Services.Abuse.AbuseOptions>(options =>
                {
                    options.SignupsEnabled = signupsEnabled;
                    options.SignupHashKey = SignupAdmissionTests.HashKey;
                });
            });
        });
    }

    private static HttpClient CreateClient(WebApplicationFactory<Program> factory) => factory.CreateClient(new()
    {
        BaseAddress = new Uri("https://localhost"),
        AllowAutoRedirect = false,
    });

    private static async Task<string> CreateUserAsync(WebApplicationFactory<Program> factory, bool linked, string? restriction = null)
    {
        using var scope = factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser { UserName = Email, Email = Email, EmailConfirmed = true };
        Assert.True((await users.CreateAsync(user, "ExternalSignIn1!")).Succeeded);
        if (linked)
            Assert.True((await users.AddLoginAsync(user, new UserLoginInfo("Google", ProviderKey, "Google"))).Succeeded);
        if (restriction is not null)
            await RestrictAsync(users, user, restriction);
        return user.Id;
    }

    private static async Task RestrictAsync(UserManager<ApplicationUser> users, ApplicationUser user, string restriction)
    {
        switch (restriction)
        {
            case "locked":
                Assert.True((await users.SetLockoutEndDateAsync(user, DateTimeOffset.UtcNow.AddHours(1))).Succeeded);
                break;
            case "unconfirmed":
                user.EmailConfirmed = false;
                Assert.True((await users.UpdateAsync(user)).Succeeded);
                break;
            case "twofactor":
                Assert.True((await users.ResetAuthenticatorKeyAsync(user)).Succeeded);
                Assert.True((await users.SetTwoFactorEnabledAsync(user, true)).Succeeded);
                break;
            default:
                throw new ArgumentOutOfRangeException(nameof(restriction));
        }
    }

    private static void AddExternalCookie(WebApplicationFactory<Program> factory, HttpClient client)
    {
        var options = factory.Services.GetRequiredService<IOptionsMonitor<CookieAuthenticationOptions>>().Get(IdentityConstants.ExternalScheme);
        var properties = new AuthenticationProperties
        {
            IssuedUtc = DateTimeOffset.UtcNow,
            ExpiresUtc = DateTimeOffset.UtcNow.AddMinutes(5),
        };
        properties.Items["LoginProvider"] = "Google";
        properties.Items["glosify:pkce_challenge"] = Pkce.CreateChallenge(Verifier);
        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, ProviderKey), new Claim(ClaimTypes.Email, Email)], IdentityConstants.ExternalScheme));
        var ticket = new AuthenticationTicket(principal, properties, IdentityConstants.ExternalScheme);
        client.DefaultRequestHeaders.Add("Cookie", $"{options.Cookie.Name}={options.TicketDataFormat.Protect(ticket)}");
    }

    private static void AssertNoApplicationCookie(WebApplicationFactory<Program> factory, HttpResponseMessage response)
    {
        var options = factory.Services.GetRequiredService<IOptionsMonitor<CookieAuthenticationOptions>>().Get(IdentityConstants.ApplicationScheme);
        var cookies = response.Headers.TryGetValues("Set-Cookie", out var values) ? values : [];
        Assert.DoesNotContain(cookies, cookie => cookie.StartsWith($"{options.Cookie.Name}=", StringComparison.Ordinal));
    }
}
