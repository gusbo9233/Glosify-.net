using System.Text.Json;
using System.Text.RegularExpressions;
using Glosify.Data;
using Glosify.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Playwright;
using Xunit;
using static Microsoft.Playwright.Assertions;

namespace Glosify.BrowserTests;

public sealed partial class PortfolioJourneys
{
    [BrowserFact]
    public async Task SavedLibrariesPaginateSwitchStreamsRenameAndDelete()
    {
        await RegisterAndSelectPolishAsync();
        var session = await Page.APIRequest.GetAsync("/api/web/session");
        var user = JsonSerializer.Deserialize<JsonElement>(await session.TextAsync()).GetProperty("userId").GetString()!;
        var (transcript, translation) = await SeedLibraryAsync(user);
        await Page.GotoAsync("/transcripts");
        await Page.Locator($"a[href='/transcripts/{transcript}']").ClickAsync();
        var captions = Page.Locator(".transcript-text p");
        await Expect(captions).ToHaveCountAsync(100);
        await Expect(captions.First).ToHaveTextAsync("Original caption 0");
        await Page.Locator(".pager select").SelectOptionAsync("2");
        await Expect(captions).ToHaveCountAsync(1);
        await Expect(captions.First).ToHaveTextAsync("Original caption 100");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Translation", Exact = true }).ClickAsync();
        await Expect(captions.First).ToHaveTextAsync("Dzień dobry");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Rename" }).ClickAsync();
        var dialog = Page.GetByRole(AriaRole.Dialog);
        await dialog.Locator("input[name=title]").FillAsync("Visiting Warsaw");
        await dialog.GetByRole(AriaRole.Button, new() { Name = "Save" }).ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Visiting Warsaw" })).ToBeVisibleAsync();
        await Page.ReloadAsync();
        await Expect(captions.First).ToHaveTextAsync("Dzień dobry");
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Visiting Warsaw" })).ToBeVisibleAsync();
        await DeleteLibraryItemAsync("transcripts", transcript);

        await Page.GotoAsync("/translations");
        await Page.Locator($"a[href='/translations/{translation}']").ClickAsync();
        await Expect(Page.Locator("main article")).ToHaveCountAsync(24);
        await Expect(Page.Locator("main article button[aria-label^=Copy]")).ToHaveCountAsync(48);
        await Page.Locator(".pager select").SelectOptionAsync("2");
        await Expect(Page.Locator("main article")).ToHaveCountAsync(1);
        await Expect(Page.Locator("main article")).ToContainTextAsync("English phrase");
        await Expect(Page.Locator("main article")).ToContainTextAsync("Polskie zdanie");
        await DeleteLibraryItemAsync("translations", translation);
    }

    private async Task DeleteLibraryItemAsync(string section, Guid id)
    {
        await Page.Locator("main").GetByRole(AriaRole.Button, new() { Name = "Delete", Exact = true }).ClickAsync();
        await Page.GetByRole(AriaRole.Dialog).GetByRole(AriaRole.Button, new() { Name = "Delete", Exact = true }).ClickAsync();
        await Expect(Page).ToHaveURLAsync(new Regex("/" + section + "$"));
        await Expect(Page.Locator("main .empty")).ToBeVisibleAsync();
        await Expect(Page.Locator($"a[href='/{section}/{id}']")).ToHaveCountAsync(0);
        await WaitForWorkspaceAsync();
        var deleted = await Page.APIRequest.GetAsync($"/api/web/{section}/{id}");
        Assert.Equal(404, deleted.Status);
    }

    private static async Task<(Guid, Guid)> SeedLibraryAsync(string user)
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? throw new InvalidOperationException("The local fixtures require a dedicated SQL database.");
        await using var db = new GlosifyContext(new DbContextOptionsBuilder<GlosifyContext>().UseSqlServer(connection).Options);
        var transcript = new RealtimeTranslationTranscript
        {
            UserId = user, TargetLanguage = "pl", Stream = "source", Title = "Two streams",
        };
        var session = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        for (var i = 0; i <= 100; i++)
        {
            transcript.Segments.Add(new()
            {
                SessionId = session, Sequence = i, Stream = "source", ProviderEventKey = "original-" + i,
                Text = "Original caption " + i, CapturedAt = now.AddSeconds(i),
            });
        }
        transcript.Segments.Add(new()
        {
            SessionId = session, Sequence = 0, Stream = "translation", ProviderEventKey = "translated",
            Text = "Dzień dobry", CapturedAt = now,
        });
        db.RealtimeTranslationTranscripts.Add(transcript);

        var translation = new SavedTranslationSession
        {
            ClientSessionId = Guid.NewGuid(), LanguageCode = "pl", UserId = user, Title = "My phrases",
        };
        for (var i = 0; i < 25; i++)
        {
            db.SavedTranslations.Add(new()
            {
                UserId = user, RequestId = Guid.NewGuid(), Session = translation, SourceLanguage = "en",
                TargetLanguage = "pl", SourceText = "English phrase " + i, TranslatedText = "Polskie zdanie " + i,
                CreatedAt = now.AddSeconds(i),
            });
        }
        await db.SaveChangesAsync();
        return (transcript.Id, translation.Id);
    }

    [BrowserFact]
    public async Task UploadedPdfSupportsByteRangesPreferencesSplitTranslationAndDeletion()
    {
        await RegisterAndSelectPolishAsync();
        var fixture = await Page.APIRequest.GetAsync("/samples/starter-pl.pdf");
        Assert.True(fixture.Ok);
        await Page.GotoAsync("/books");
        await Page.Locator(".book-upload input[type=file]").SetInputFilesAsync(new FilePayload
        {
            Name = "Polish lesson.pdf", MimeType = "application/pdf", Buffer = await fixture.BodyAsync(),
        });
        var uploaded = await Page.RunAndWaitForResponseAsync(
            () => Page.GetByRole(AriaRole.Button, new() { Name = "Add to library" }).ClickAsync(),
            response => response.Request.Method == "POST" && new Uri(response.Url).AbsolutePath == "/api/web/books");
        Assert.Equal(200, uploaded.Status);
        var id = JsonSerializer.Deserialize<JsonElement>(await uploaded.TextAsync()).GetProperty("id").GetGuid();
        var tile = Page.Locator(".book-tile").Filter(new() { Has = Page.Locator($"a[href='/books/{id}']") });
        await Expect(tile.Locator("canvas.is-rendered")).ToBeVisibleAsync();
        var bytes = await Page.APIRequest.GetAsync($"/api/web/books/{id}/file",
            new() { Headers = new Dictionary<string, string> { ["Range"] = "bytes=0-255" } });
        Assert.Equal(206, bytes.Status);
        Assert.Equal(256, (await bytes.BodyAsync()).Length);

        await tile.GetByRole(AriaRole.Link).ClickAsync();
        await Expect(Page.Locator("[data-reader-tts]")).ToBeEnabledAsync();
        await Page.SetViewportSizeAsync(390, 844);
        await Page.Locator("[data-zoom-in]").ClickAsync();
        await Expect(Page.Locator("[data-reader-tts]")).ToBeEnabledAsync();
        await Page.GetByRole(AriaRole.Button, new() { Name = "Rotate clockwise" }).ClickAsync();
        await Expect(Page.Locator("[data-reader-tts]")).ToBeEnabledAsync();
        Assert.True(await Page.EvaluateAsync<bool>("document.body.scrollWidth <= innerWidth"));
        var preference = await Page.RunAndWaitForResponseAsync(
            () => Page.Locator("[data-translation-language]").SelectOptionAsync("Swedish"),
            response => response.Request.Method == "PUT" && response.Url.EndsWith("/TranslationPreference", StringComparison.Ordinal));
        Assert.Equal(200, preference.Status);
        // Reopen via client navigation while the reader query is still fresh.
        await Page.GetByRole(AriaRole.Link, new() { Name = "Back to books" }).ClickAsync();
        await Expect(tile.Locator("canvas.is-rendered")).ToBeVisibleAsync();
        await tile.GetByRole(AriaRole.Link).ClickAsync();
        await Expect(Page.Locator("[data-translation-language]")).ToHaveValueAsync("Swedish");
        await Expect(Page.Locator("[data-reader-tts]")).ToBeEnabledAsync();
        await Page.ReloadAsync();
        await Expect(Page.Locator("[data-translation-language]")).ToHaveValueAsync("Swedish");
        await Expect(Page.Locator("[data-reader-tts]")).ToBeEnabledAsync();
        // Only the external translation is simulated. The reader and the file are real.
        await Page.RouteAsync("**/Pages/*/Translation", route =>
        {
            var request = JsonSerializer.Deserialize<JsonElement>(route.Request.PostData!);
            var segments = request.GetProperty("segments").EnumerateArray().Select(segment =>
            {
                var copy = segment.Deserialize<Dictionary<string, object>>()!;
                copy["translation"] = "Hej!";
                return copy;
            }).ToArray();
            return route.FulfillAsync(new() { Json = new { targetLanguage = "Swedish", segments } });
        });
        await Page.Locator("[data-translation-toggle]").ClickAsync();
        await Expect(Page.Locator("[data-translation-toggle]")).ToHaveAttributeAsync("data-translation-state", "ready");
        await Page.Locator("[data-split-view-toggle]").ClickAsync();
        await Page.Locator("[data-reader-mobile-view=translation]").ClickAsync();
        await Expect(Page.Locator("[data-translation-segment]").First).ToContainTextAsync("Hej!");
        await Page.GetByRole(AriaRole.Link, new() { Name = "Back to books" }).ClickAsync();
        await Expect(tile.Locator("canvas.is-rendered")).ToBeVisibleAsync();
        await tile.GetByRole(AriaRole.Button).ClickAsync();
        await Page.GetByRole(AriaRole.Dialog).GetByRole(AriaRole.Button, new() { Name = "Delete", Exact = true }).ClickAsync();
        await Expect(tile).ToHaveCountAsync(0);
        var deleted = await Page.APIRequest.GetAsync($"/api/web/books/{id}/file");
        Assert.Equal(404, deleted.Status);
    }
}
