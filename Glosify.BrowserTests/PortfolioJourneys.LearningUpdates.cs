using System.Text.Json;
using Microsoft.Playwright;
using Xunit;
using static Microsoft.Playwright.Assertions;

namespace Glosify.BrowserTests;

public sealed partial class PortfolioJourneys
{
    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AssistantLearningChanges_RefreshWithoutNavigation_AndProtectUnsavedInput()
    {
        await SetupChatRaceAsync(route => FulfillHistoryAsync(route, "History"));
        await Page.EvaluateAsync("window.learningNavigationSentinel = 'same-document'");
        var version = 1;
        var id = Guid.NewGuid();
        await Page.RouteAsync("**/api/web/quizzes", async route =>
        {
            if (version == 3)
            {
                await route.FulfillAsync(new() { Status = 503, ContentType = "application/problem+json",
                    Body = """{"detail":"The library could not refresh."}""" });
                return;
            }
            await route.FulfillAsync(new()
            {
                ContentType = "application/json",
                Body = JsonSerializer.Serialize(new
                {
                    quizzes = new[] { new { id, name = $"Quiz version {version}", sourceLanguage = "English",
                        targetLanguage = "Polish", createdAt = DateTime.UtcNow, collectionId = (Guid?)null } },
                    wordCounts = new Dictionary<Guid, int> { [id] = 0 },
                    collections = Array.Empty<object>(),
                    importPrompt = "Instructions",
                }),
            });
        });

        await OpenRaceAssistantAsync();
        await LearningChangeAsync("created");
        var card = Page.Locator("article[draggable] h3");
        await Expect(card).ToHaveTextAsync("Quiz version 1");
        await Expect(Page.Locator("[data-assistant-panel]")).ToBeVisibleAsync();
        await Page.Keyboard.PressAsync("Escape");
        await Page.GetByRole(AriaRole.Button, new() { Name = "New Quiz", Exact = true }).ClickAsync();
        var draft = Page.GetByLabel("Quiz Name", new() { Exact = true });
        await draft.FillAsync("Do not discard");
        version = 2;
        await LearningChangeAsync("renamed");
        // React can refresh the list independently of the active editor.
        await Expect(card).ToHaveTextAsync("Quiz version 2");
        await Expect(draft).ToHaveValueAsync("Do not discard");
        version = 3;
        ExpectHttpFailure("GET", "/api/web/quizzes", 503);
        await LearningChangeAsync("error");
        await Expect(Page.Locator("main [role=alert]")).ToContainTextAsync("The library could not refresh.");
        await Expect(draft).ToHaveValueAsync("Do not discard");
        await Expect(card).ToHaveTextAsync("Quiz version 2");
        version = 4;
        await LearningChangeAsync("undone");
        await Expect(card).ToHaveTextAsync("Quiz version 4");
        await Expect(draft).ToHaveValueAsync("Do not discard");
        await Expect(Page.Locator("main [role=alert]")).ToHaveCountAsync(0);
        Assert.Equal("same-document", await Page.EvaluateAsync<string>("window.learningNavigationSentinel"));
    }

    private Task LearningChangeAsync(string revision) => Page.EvaluateAsync("revision => window.dispatchEvent(new CustomEvent('assistant:changes', { detail: { id: 'learning-run', changeRevision: revision, resourceChanges: [] } }))", revision);
}
