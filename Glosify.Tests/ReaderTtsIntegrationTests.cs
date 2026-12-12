using System.Net;
using System.Net.Http.Json;
using Glosify.Contracts;
using Glosify.Services.Language;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Glosify.Tests;

public sealed class ReaderTtsIntegrationTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    [Theory]
    [InlineData("Danish", "da-DK")]
    [InlineData("Swedish", "sv-SE")]
    [InlineData("Cantonese", "zh-HK")]
    public async Task Browser_pronunciation_uses_server_owned_locale_aliases(string name, string expectedLocale)
    {
        using var client = factory.CreateClient();
        var languages = await client.GetFromJsonAsync<LanguageOption[]>("/api/web/languages");
        var option = Assert.Single(languages!, item => item.Name == name);
        Assert.True(option.IsLanguageLearning);
        Assert.Equal(expectedLocale, option.SpeechLocale);
        var source = QuizLanguageCatalog.Find(name)!;
        Assert.Contains(source.ScribeCode, option.Aliases);
        Assert.Contains(source.TranslatorCode, option.Aliases);
        Assert.All(source.Aliases, alias => Assert.Contains(alias, option.Aliases));
    }

    [Fact]
    public async Task Browser_catalog_excludes_Freestyle_from_pronunciation_and_has_no_unresolved_languages()
    {
        using var client = factory.CreateClient();
        var languages = await client.GetFromJsonAsync<LanguageOption[]>("/api/web/languages");
        Assert.Equal(QuizLanguageCatalog.All.Count, languages!.Length);
        Assert.Equal("Freestyle", Assert.Single(languages, item => !item.IsLanguageLearning).Name);
        Assert.All(languages.Where(item => item.IsLanguageLearning), item => Assert.NotEmpty(item.SpeechLocale));
    }

    [Fact]
    public async Task Guest_with_antiforgery_cookie_still_cannot_request_paid_voices()
    {
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        await client.SetWebAntiforgeryAsync();
        using var result = await client.GetAsync("/api/tts/voices?lang=es");
        await result.AssertProblemAsync(HttpStatusCode.Unauthorized);
    }
}
