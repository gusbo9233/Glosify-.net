using System.Net;
using System.Net.Http.Json;
using Glosify.Contracts;
using Glosify.Services.Language;
using AngleSharp.Html.Parser;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Localization;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Glosify.Tests;

public sealed class GuestBrowsingTests : IClassFixture<GuestWebApplicationFactory>
{
    private readonly HttpClient _client;
    public GuestBrowsingTests(GuestWebApplicationFactory factory) =>
        _client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

    private async Task<StarterSample> SampleAsync()
    {
        using var response = await _client.GetAsync("/api/web/guest");
        response.EnsureSuccessStatusCode();
        Assert.True(response.Headers.CacheControl?.NoStore);
        return Assert.IsType<StarterSample>(await response.Content.ReadFromJsonAsync<StarterSample>());
    }

    [Fact]
    public async Task Default_sample_is_Spanish_and_reading_it_does_not_set_a_preference()
    {
        Assert.Null((await _client.SessionAsync()).Language);
        var sample = await SampleAsync();
        Assert.Equal("es", sample.ContentCode);
        Assert.Equal("en", sample.SourceCode);
        Assert.Contains("Spanish", sample.QuizName);
        Assert.Contains("Spanish", sample.ConversationTitle);
        Assert.Null((await _client.SessionAsync()).Language);
    }

    [Fact]
    public async Task SampleDisplayLanguageSelector_PostsToRealEndpointAndReturnsToSample()
    {
        await _client.SetWebAntiforgeryAsync();
        var response = await _client.PostAsync("/display-language", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["culture"] = "sv-SE", ["returnUrl"] = "/preview/books/sample"
        }));
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("/preview/books/sample", response.Headers.Location!.OriginalString);
        Assert.Contains(response.Headers.GetValues("Set-Cookie"), cookie => cookie.StartsWith(CookieRequestCultureProvider.DefaultCookieName + "=", StringComparison.Ordinal));
        Assert.Equal("sv-SE", (await _client.SessionAsync()).Culture);
        Assert.Equal("es", (await SampleAsync()).ContentCode);
    }

    [Fact]
    public async Task Signed_in_sample_uses_account_language_and_does_not_leak_personal_content()
    {
        using var fixture = new AvatarFixture();
        using var client = await fixture.Client("learner", "Polish");
        var sample = await client.GetFromJsonAsync<StarterSample>("/api/web/guest");
        Assert.Equal("pl", sample!.ContentCode);
        Assert.Equal(Glosify.Services.Guest.GuestSamples.SampleId, sample.Id);
        Assert.Equal("learner", (await client.SessionAsync()).UserId);
    }

    [Theory]
    [InlineData("books/11111111-1111-1111-1111-111111111111")]
    [InlineData("books/11111111-1111-1111-1111-111111111111/file")]
    [InlineData("quizzes/11111111-1111-1111-1111-111111111111")]
    [InlineData("transcripts/11111111-1111-1111-1111-111111111111")]
    [InlineData("translations/11111111-1111-1111-1111-111111111111")]
    [InlineData("practice/flashcards/example")]
    [InlineData("practice/typing/example")]
    [InlineData("books")]
    [InlineData("transcripts")]
    [InlineData("translations")]
    [InlineData("quizzes")]
    [InlineData("anki")]
    [InlineData("account/balance")]
    [InlineData("assistant/Chats")]
    public async Task PersonalResources_StillRequireLogin(string route)
    {
        using var response = await _client.GetAsync("/api/web/" + route);
        await response.AssertProblemAsync(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [InlineData("books")]
    [InlineData("quizzes")]
    [InlineData("anki/quizzes")]
    [InlineData("assistant/Send")]
    [InlineData("practice/typing")]
    [InlineData("practice/flashcards")]
    public async Task PersonalMutations_ChallengeWithoutExecuting(string route)
    {
        await _client.SetWebAntiforgeryAsync();
        using var response = route == "books"
            ? await _client.PostAsync("/api/web/books", new MultipartFormDataContent())
            : await _client.PostAsJsonAsync("/api/web/" + route, new { });
        await response.AssertProblemAsync(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Incorrect_upload_content_type_cannot_redirect_anonymous_API_requests_to_login()
    {
        using var response = await _client.PostAsJsonAsync("/api/web/books", new { });
        await response.AssertProblemAsync(HttpStatusCode.Unauthorized);
        Assert.True(response.Headers.CacheControl?.NoStore);
    }

    [Fact]
    public async Task PaidSpeechApi_RemainsUnauthorized()
    {
        var response = await _client.GetAsync("/api/tts/voices?lang=es");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task GuestLanguageSelection_UsesCookieAndRejectsExternalRedirect()
    {
        var input = new { language = "Spanish", returnUrl = "https://example.com" };
        await (await _client.PutAsJsonAsync("/api/web/languages", input)).AssertProblemAsync(HttpStatusCode.BadRequest);
        await _client.SetWebAntiforgeryAsync();
        var response = await _client.PutAsJsonAsync("/api/web/languages", input);
        response.EnsureSuccessStatusCode();
        Assert.Null(response.Headers.Location);
        Assert.Contains(response.Headers.GetValues("Set-Cookie"), cookie => cookie.StartsWith("glosify.guest-language=Spanish", StringComparison.Ordinal));
        Assert.Equal("es", (await _client.SessionAsync()).Language?.Code);
        await (await _client.PutAsJsonAsync("/api/web/languages", new { language = "unknown" }))
            .AssertProblemAsync(HttpStatusCode.BadRequest);
        Assert.Equal("es", (await SampleAsync()).ContentCode);
        Assert.Equal(HttpStatusCode.NoContent, (await _client.DeleteAsync("/api/web/languages")).StatusCode);
        Assert.Null((await _client.SessionAsync()).Language);
    }

    [Theory]
    [InlineData("/preview/books/sample", "/preview/books/sample")]
    [InlineData("https://example.com", "/")]
    [InlineData("//example.com", "/")]
    public async Task Language_form_without_scripts_requires_a_token_and_only_redirects_locally(string target, string expected)
    {
        var input = new Dictionary<string, string> { ["language"] = "Polish", ["returnUrl"] = target };
        using var rejected = await _client.PostAsync("/learning-language", new FormUrlEncodedContent(input));
        await rejected.AssertProblemAsync(HttpStatusCode.BadRequest);
        Assert.Null((await _client.SessionAsync()).Language);
        input["__RequestVerificationToken"] = (await _client.GetFromJsonAsync<RequestToken>("/api/web/session/antiforgery"))!.Token;
        using var response = await _client.PostAsync("/learning-language", new FormUrlEncodedContent(input));
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal(expected, response.Headers.Location?.OriginalString);
        Assert.Equal("pl", (await SampleAsync()).ContentCode);
    }

    public static IEnumerable<object[]> SupportedSamples =>
        QuizLanguageCatalog.All.Select(language => new object[] { language.Code, language.Name });

    [Theory]
    [MemberData(nameof(SupportedSamples))]
    public async Task EveryLanguage_HasMatchingLibrariesPracticeAndBook(string code, string name)
    {
        _client.DefaultRequestHeaders.Add("Cookie", $"glosify.guest-language={Uri.EscapeDataString(name)}");
        var sample = await SampleAsync();
        Assert.Equal(code, sample.ContentCode);
        Assert.Equal(name, sample.Language);
        Assert.Equal(5, sample.Cards.Count);
        Assert.All(sample.Cards, card =>
        {
            Assert.False(string.IsNullOrWhiteSpace(card.Source));
            Assert.False(string.IsNullOrWhiteSpace(card.Target));
        });
        Assert.NotEmpty(sample.Transcript);
        Assert.Equal(sample.Transcript.Count, sample.Translation.Count);
        Assert.NotEmpty(sample.TranslatedText);
        Assert.NotEmpty(sample.OriginalText);
        Assert.Equal(code != "free", (await _client.SessionAsync()).Language?.IsLanguageLearning);
        Assert.Equal($"/samples/starter-{code}.pdf", sample.PdfUrl);
        using var pdf = await _client.GetAsync(sample.PdfUrl);
        Assert.Equal(HttpStatusCode.OK, pdf.StatusCode);
        Assert.Equal("application/pdf", pdf.Content.Headers.ContentType?.MediaType);
        Assert.True((await pdf.Content.ReadAsByteArrayAsync()).AsSpan().StartsWith("%PDF-"u8));
    }

    [Fact]
    public async Task PolishLegacyCookie_ControlsEverySampleAndGuestSelectionOverridesIt()
    {
        _client.DefaultRequestHeaders.Add("Cookie", "glosify.language=Polish");
        var sample = await SampleAsync();
        Assert.Equal("Polish essentials", sample.QuizName);
        Assert.Contains(sample.Cards, card => card.Target == "cześć");
        Assert.Contains("Jak się masz?", sample.Transcript);
        Assert.Contains("How are you?", sample.Translation);
        Assert.Contains("Mam się dobrze.", sample.OriginalText);
        _client.DefaultRequestHeaders.Remove("Cookie");
        _client.DefaultRequestHeaders.Add("Cookie", "glosify.language=Polish; glosify.guest-language=Japanese");
        var switched = await SampleAsync();
        Assert.Contains(switched.Cards, card => card.Target == "こんにちは");
        Assert.Equal("Japanese", switched.Language);
        Assert.DoesNotContain("Polish", switched.QuizName);
    }

    [Fact]
    public async Task DialogLogin_RendersOnlyFormAndRejectsExternalReturnUrl()
    {
        var response = await _client.GetAsync("/login?dialog=true&returnUrl=https://example.com");
        response.EnsureSuccessStatusCode();
        var html = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("<!DOCTYPE", html, StringComparison.OrdinalIgnoreCase);
        var document = new HtmlParser().ParseDocument(html);
        Assert.Contains("dialog=true", document.QuerySelector(".auth-form")!.GetAttribute("action"));
        Assert.DoesNotContain("example.com", html);
        Assert.NotNull(document.QuerySelector("input[name='__RequestVerificationToken']"));
    }

    [Fact]
    public async Task DialogLogin_InvalidInputReturnsFormErrors()
    {
        var page = await _client.GetStringAsync("/login?dialog=true&returnUrl=/Books");
        var token = new HtmlParser().ParseDocument(page).QuerySelector("input[name='__RequestVerificationToken']")!.GetAttribute("value")!;
        var response = await _client.PostAsync("/login?dialog=true&returnUrl=/Books", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["__RequestVerificationToken"] = token, ["Email"] = "invalid", ["Password"] = ""
        }));
        response.EnsureSuccessStatusCode();
        var document = new HtmlParser().ParseDocument(await response.Content.ReadAsStringAsync());
        Assert.NotNull(document.QuerySelector(".auth-error"));
        Assert.NotNull(document.QuerySelector(".auth-form"));
    }
}

public sealed class GuestWebApplicationFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
            new Dictionary<string, string?> { ["Demo:Enabled"] = "false" }));
    }
}
