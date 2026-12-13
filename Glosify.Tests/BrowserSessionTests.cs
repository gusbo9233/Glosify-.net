using System.Security.Claims;
using System.Text.Json;
using System.Text.Encodings.Web;
using System.Net.Http.Json;
using Glosify.Contracts;
using Glosify.Models.Entities;
using Glosify.Models.Library;
using Glosify.Services.Ai;
using Glosify.Services.Books;
using Glosify.Services.Language;
using Glosify.Services.Quizzes;
using Glosify.Services.RealtimeTranslation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Xunit;

namespace Glosify.Tests;

/// <summary>
/// Covers the data required by the React shell. Assistant libraries are
/// fetched only after the panel opens, and a failure in one optional picker must not turn
/// either the page or the options request into a 500.
/// </summary>
public sealed class BrowserSessionTests
{
    [Fact]
    public async Task Assistant_panel_defers_context_picker_lookups_until_requested()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var session = await client.SessionAsync();
        var services = factory.Services.GetRequiredService<ChromeServicesBase>();
        Assert.Equal("pl", session.Language?.Code);
        Assert.Equal(0, services.QuizLibraryCalls);
        Assert.Equal(0, services.BookLibraryCalls);
        Assert.Equal(0, services.LanguagePreferenceCalls);
        Assert.Equal(0, services.TranscriptLibraryCalls);

        var response = await client.GetAsync("/api/web/assistant/context-options");
        response.EnsureSuccessStatusCode();
        using var options = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal("Market Polish", options.RootElement.GetProperty("quizzes")[0].GetProperty("name").GetString());
        Assert.Equal("Tatry Guide", options.RootElement.GetProperty("books")[0].GetProperty("title").GetString());
        Assert.Equal("Kraków market", options.RootElement.GetProperty("transcripts")[0].GetProperty("title").GetString());
        Assert.Equal(1, services.QuizLibraryCalls);
        Assert.Equal(1, services.BookLibraryCalls);
        Assert.Equal(1, services.LanguagePreferenceCalls);
        Assert.Equal(1, services.TranscriptLibraryCalls);
    }

    [Fact]
    public async Task Credit_pill_shows_the_balance_and_the_language_pill_the_selection()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient();

        var session = await client.SessionAsync();
        var credits = await client.GetFromJsonAsync<CreditBalance>("/api/web/account/balance");
        Assert.Equal(42, credits?.AvailableCredits);
        Assert.False(session.IsAdmin);
        Assert.Equal("Polish", session.Language?.Name);
    }

    [Theory]
    [InlineData("sv", "Swedish")]
    [InlineData("freestyle", "Freestyle")]
    public async Task Saved_language_is_shown_without_a_browser_selection(string savedLanguage, string expectedName)
    {
        using var factory = CreateFactory(currentLanguage: null, savedLanguage: savedLanguage);
        var session = await factory.CreateClient().SessionAsync();
        Assert.Equal(expectedName, session.Language?.Name);
        Assert.Equal(1, factory.Services.GetRequiredService<ChromeServicesBase>().LanguagePreferenceCalls);
        Assert.Equal(savedLanguage != "freestyle", session.Language?.IsLanguageLearning);
    }

    [Fact]
    public async Task Missing_browser_and_account_selection_still_asks_for_a_language()
    {
        using var factory = CreateFactory(currentLanguage: null, savedLanguage: null);
        Assert.Null((await factory.CreateClient().SessionAsync()).Language);
    }

    [Fact]
    public async Task Admin_settings_are_only_rendered_for_an_approved_account_id()
    {
        using var factory = CreateFactory(administratorId: "learner-1");
        Assert.True((await factory.CreateClient().SessionAsync()).IsAdmin);
    }

    [Fact]
    public async Task Session_supplies_the_account_and_display_choices_with_a_separate_antiforgery_cookie()
    {
        using var factory = CreateFactory();
        var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        var session = await client.SessionAsync();
        Assert.Equal("learner-1", session.UserId);
        Assert.Equal("learner@example.test", session.Email);
        Assert.Contains(session.Cultures, choice => choice.Name == "en-GB");
        await client.SetWebAntiforgeryAsync();
        var response = await client.PostAsync("/Account/Logout", new FormUrlEncodedContent([]));
        Assert.Equal(System.Net.HttpStatusCode.Redirect, response.StatusCode);
    }

    [Fact]
    public async Task Https_session_issues_a_secure_antiforgery_cookie()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
        });

        using var response = await client.GetAsync("/api/web/session/antiforgery");
        response.EnsureSuccessStatusCode();
        var cookies = Microsoft.Net.Http.Headers.SetCookieHeaderValue.ParseList(response.Headers.GetValues("Set-Cookie").ToList());
        var proof = Assert.Single(cookies, cookie => cookie.Name.StartsWith(".AspNetCore.Antiforgery.", StringComparison.Ordinal));
        Assert.True(proof.Secure);
        Assert.True(proof.HttpOnly);
    }

    [Fact]
    public async Task Freestyle_turns_off_language_bound_features()
    {
        using var factory = CreateFactory(currentLanguage: QuizLanguageCatalog.FreestyleName);
        var client = factory.CreateClient();
        var session = await client.SessionAsync();
        Assert.False(session.Language?.IsLanguageLearning);
        foreach (var route in new[] { "translations", "transcripts" })
            await (await client.GetAsync("/api/web/" + route)).AssertProblemAsync(System.Net.HttpStatusCode.Conflict);
    }

    /// <summary>
    /// Every lookup behind the chrome throws. The page and the best-effort options endpoint
    /// must still respond; a missing dropdown or credit badge is not a reason to serve a 500.
    /// </summary>
    [Fact]
    public async Task Chrome_still_renders_when_every_lookup_fails()
    {
        using var factory = CreateFactory(failing: true);
        var client = factory.CreateClient();

        var session = await client.SessionAsync();
        Assert.Equal("learner-1", session.UserId);
        var balance = await client.GetAsync("/api/web/account/balance");
        Assert.False(balance.IsSuccessStatusCode);
        Assert.Equal("application/problem+json", balance.Content.Headers.ContentType?.MediaType);

        var response = await client.GetAsync("/api/web/assistant/context-options");
        response.EnsureSuccessStatusCode();
        using var options = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(0, options.RootElement.GetProperty("quizzes").GetArrayLength());
        Assert.Equal(0, options.RootElement.GetProperty("books").GetArrayLength());
        Assert.Equal(0, options.RootElement.GetProperty("transcripts").GetArrayLength());
    }

    private static WebApplicationFactory<Program> CreateFactory(
        bool failing = false,
        string? currentLanguage = "Polish",
        string? savedLanguage = "pl",
        string? administratorId = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["Admin:UserIds:0"] = administratorId,
                    ["Admin:Emails:0"] = "learner@example.test",
                }));
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IAiCreditService>();
                services.RemoveAll<IQuizService>();
                services.RemoveAll<IBookDocumentService>();
                services.RemoveAll<IRealtimeTranslationTranscriptService>();
                services.RemoveAll<IQuizLanguagePreferenceService>();
                services.RemoveAll<ILanguageContext>();

                if (currentLanguage is null)
                    services.AddScoped<ILanguageContext, CookieLanguageContext>();
                else
                    services.AddSingleton<ILanguageContext>(new FixedLanguageContext(currentLanguage));
                ChromeServicesBase chrome = failing
                    ? new ThrowingChromeServices()
                    : new StubChromeServices(savedLanguage);
                services.AddSingleton(chrome);
                services.AddSingleton<IAiCreditService>(chrome);
                services.AddSingleton<IQuizService>(chrome);
                services.AddSingleton<IBookDocumentService>(chrome);
                services.AddSingleton<IRealtimeTranslationTranscriptService>(chrome);
                services.AddSingleton<IQuizLanguagePreferenceService>(chrome);

                services
                    .AddAuthentication(options =>
                    {
                        options.DefaultAuthenticateScheme = TestAuthHandler.TestScheme;
                        options.DefaultChallengeScheme = TestAuthHandler.TestScheme;
                        options.DefaultForbidScheme = TestAuthHandler.TestScheme;
                    })
                    .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(
                        TestAuthHandler.TestScheme,
                        _ => { });
            });
        });

    private sealed class FixedLanguageContext(string? currentLanguage) : ILanguageContext
    {
        public string? CurrentLanguage { get; } = currentLanguage;
        public IReadOnlyList<string> SupportedLanguages { get; } = ["Polish"];
        public bool TrySetLanguage(string language) => false;
        public void Clear()
        {
        }
    }

    private sealed class TestAuthHandler(
        IOptionsMonitor<AuthenticationSchemeOptions> options,
        ILoggerFactory logger,
        UrlEncoder encoder) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
    {
        public const string TestScheme = "LayoutTests";

        protected override Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            Claim[] claims =
            [
                new(ClaimTypes.NameIdentifier, "learner-1"),
                new(ClaimTypes.Email, "learner@example.test"),
                new(ClaimTypes.Name, "learner@example.test"),
            ];
            var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, TestScheme));
            return Task.FromResult(
                AuthenticateResult.Success(new AuthenticationTicket(principal, TestScheme)));
        }
    }
}
