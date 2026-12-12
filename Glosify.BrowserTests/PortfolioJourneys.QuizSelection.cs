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
    private ILocator ChooseWords => Page.GetByRole(AriaRole.Button, new() { NameRegex = new Regex("Choose words individually") });
    private ILocator StartQuiz => Page.GetByRole(AriaRole.Button, new() { Name = "Start Quiz", Exact = true });

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task SentenceModeClearsHiddenWordSelectionAndRestoresRangeControls()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await AddWordAsync("kot", "cat");
        await Expect(Page.Locator("article.list-line")).ToHaveCountAsync(2);
        await Page.GetByRole(AriaRole.Link, new() { Name = "Start Quiz" }).ClickAsync();
        var sliders = Page.GetByRole(AriaRole.Slider);
        await Expect(sliders).ToHaveCountAsync(2);
        await ChooseWords.ClickAsync();
        await Page.GetByRole(AriaRole.Checkbox).First.UncheckAsync();
        await Page.GetByRole(AriaRole.Button, new() { Name = "Apply selection" }).ClickAsync();
        await Expect(sliders).ToHaveCountAsync(0);
        await Expect(Page.Locator(".key-values")).ToContainTextAsync("1 / 2");

        await Page.Locator("fieldset button").Filter(new() { HasText = "Sentences" }).ClickAsync();
        await Expect(ChooseWords).ToHaveCountAsync(0);
        await Expect(StartQuiz).ToBeDisabledAsync();
        await Expect(Page.Locator(".key-values")).ToContainTextAsync("0 / 0");

        await Page.Locator("fieldset button").Filter(new() { HasText = "Words" }).First.ClickAsync();
        await Expect(sliders).ToHaveCountAsync(2);
        await Expect(Page.Locator(".key-values")).ToContainTextAsync("2 / 2");
        await ChooseWords.ClickAsync();
        await Expect(Page.Locator(".check-list input:checked")).ToHaveCountAsync(2);
        await Page.Keyboard.PressAsync("Escape");
        var request = await Page.RunAndWaitForRequestAsync(() => StartQuiz.ClickAsync(),
            req => req.Method == "POST" && new Uri(req.Url).AbsolutePath == "/api/web/practice/flashcards");
        Assert.Equal(JsonValueKind.Null, JsonSerializer.Deserialize<JsonElement>(request.PostData!).GetProperty("selectedWordIds").ValueKind);
        await Expect(Page.Locator(".practice .prompt")).ToBeVisibleAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task SelectedFlashcardResetRetainsSelectionAndLeavesGenericSessionIntact()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await Page.GetByRole(AriaRole.Link, new() { Name = "Start Quiz" }).ClickAsync();
        await ChooseWords.ClickAsync();
        var wordId = await Page.GetByRole(AriaRole.Checkbox).First.InputValueAsync();
        await Page.Keyboard.PressAsync("Escape");
        var settings = Page.Url;
        await StartQuiz.ClickAsync();
        await Expect(Page.Locator(".exercise h1")).ToHaveTextAsync("house");
        var genericSession = Page.Url;
        await WaitForWorkspaceAsync();
        await Page.GotoAsync($"{settings}?selectedWordIds={Uri.EscapeDataString(wordId)}&wordRangeStart=20&wordRangeEnd=80");
        await WaitForWorkspaceAsync();
        await StartQuiz.ClickAsync();
        await Expect(Page.Locator(".exercise h1")).ToHaveTextAsync("house");
        var selectedSession = Page.Url;
        Assert.NotEqual(genericSession, selectedSession);

        var reset = await Page.RunAndWaitForRequestAsync(
            () => Page.GetByRole(AriaRole.Button, new() { Name = "Restart full quiz" }).ClickAsync(),
            req => req.Method == "POST" && new Uri(req.Url).AbsolutePath == "/api/web/practice/flashcards");
        var body = JsonSerializer.Deserialize<JsonElement>(reset.PostData!);
        Assert.True(body.GetProperty("restart").GetBoolean());
        Assert.Equal(wordId, body.GetProperty("selectedWordIds").GetString());
        Assert.Equal(20, body.GetProperty("rangeStart").GetInt32());
        Assert.Equal(80, body.GetProperty("rangeEnd").GetInt32());
        await Expect(Page).Not.ToHaveURLAsync(selectedSession);
        await Expect(Page.Locator(".exercise h1")).ToHaveTextAsync("house");
        var href = await Page.Locator(".practice nav .icon-btn").GetAttributeAsync("href");
        Assert.Contains("selectedWordIds=" + Uri.EscapeDataString(wordId), href);
        Assert.Contains("wordRangeStart=20", href);
        Assert.Contains("wordRangeEnd=80", href);
        await WaitForWorkspaceAsync();
        await Page.GotoAsync(settings);
        await WaitForWorkspaceAsync();
        await StartQuiz.ClickAsync();
        await Expect(Page).ToHaveURLAsync(genericSession);
        await Expect(Page.Locator(".exercise h1")).ToHaveTextAsync("house");
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task LargeWordSelectionSurvivesNavigationAndFullReloadWithoutLongUrls()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        var quizId = Guid.Parse(new Uri(Page.Url).Segments.Last());
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? throw new InvalidOperationException("The local fixtures require a dedicated SQL database.");
        await using (var db = new GlosifyContext(new DbContextOptionsBuilder<GlosifyContext>().UseSqlServer(connection).Options))
        {
            db.Words.AddRange(Enumerable.Range(1, 1000).Select(i => new Word
            {
                Id = Guid.NewGuid().ToString("N"), QuizId = quizId, Lemma = $"dom {i}", Translation = $"house {i}",
            }));
            await db.SaveChangesAsync();
        }

        await Page.GotoAsync($"/quizzes/{quizId}/settings");
        await ChooseWords.ClickAsync();
        var checkedWords = Page.Locator(".check-list input:checked");
        await Expect(checkedWords).ToHaveCountAsync(1000);
        var selected = await checkedWords.EvaluateAllAsync<string[]>("items => items.map(item => item.value)");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Apply selection" }).ClickAsync();
        await StartQuiz.ClickAsync();
        var changeSettings = Page.Locator(".practice nav .icon-btn");
        var link = await changeSettings.GetAttributeAsync("href");
        Assert.Contains("fromSession=", link);
        Assert.DoesNotContain("selectedWordIds=", link);
        Assert.True(link!.Length < 512);
        await changeSettings.ClickAsync();
        var picked = Page.GetByRole(AriaRole.Button, new() { Name = "1000 of 1001 words picked individually" });
        await Expect(picked).ToBeVisibleAsync();
        await WaitForWorkspaceAsync();
        await Page.ReloadAsync();
        await picked.ClickAsync();
        await Expect(checkedWords).ToHaveCountAsync(1000);
        Assert.Equal(selected, await checkedWords.EvaluateAllAsync<string[]>("items => items.map(item => item.value)"));
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task ImageExtractionValidatesFilesAndLetsTheLearnerEditBeforeSending()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        var quizId = new Uri(Page.Url).Segments.Last();
        var extractions = 0;
        var sent = 0;
        await Page.RouteAsync("**/api/web/quizzes/*/image", async route =>
        {
            Assert.Equal($"/api/web/quizzes/{quizId}/image", new Uri(route.Request.Url).AbsolutePath);
            Assert.StartsWith("multipart/form-data", route.Request.Headers["content-type"]);
            Assert.False(string.IsNullOrEmpty(route.Request.Headers["requestverificationtoken"]));
            await route.FulfillAsync(new() { Json = new { text = $"Draft {++extractions}" } });
        });
        await Page.RouteAsync("**/api/web/assistant/runs/chats/*", route =>
        {
            if (route.Request.Method != "POST") return route.ContinueAsync();
            sent++;
            return route.FulfillAsync(new() { Status = 204 });
        });
        await Page.GetByRole(AriaRole.Button, new() { Name = "Use a picture" }).ClickAsync();
        var file = Page.Locator("[role=dialog] input[type=file]");
        var extract = Page.GetByRole(AriaRole.Button, new() { Name = "Extract text" });
        await file.SetInputFilesAsync(new FilePayload { Name = "bad.webp", MimeType = "image/webp", Buffer = [1] });
        await Expect(extract).ToBeDisabledAsync();
        await Expect(Page.GetByRole(AriaRole.Alert)).ToContainTextAsync("PNG or JPEG");
        await file.EvaluateAsync("""
            input => {
              const data = new DataTransfer()
              data.items.add(new File([new Uint8Array(8 * 1024 * 1024 + 1)], 'big.png', {type:'image/png'}))
              input.files = data.files
              input.dispatchEvent(new Event('change', {bubbles:true}))
            }
            """);
        await Expect(Page.GetByRole(AriaRole.Alert)).ToContainTextAsync("smaller image");
        await Expect(extract).ToBeDisabledAsync();
        Assert.Equal(0, extractions);
        var text = Page.GetByLabel("Extracted text");
        for (var i = 1; i <= 2; i++)
        {
            await file.SetInputFilesAsync(new FilePayload { Name = $"scan{i}.png", MimeType = "image/png", Buffer = [1, 2, 3] });
            await extract.ClickAsync();
            await Expect(text).ToHaveValueAsync($"Draft {i}");
        }
        await Page.EvaluateAsync("Object.defineProperty(navigator, 'clipboard', {value:undefined,configurable:true})");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Copy", Exact = true }).ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Alert)).ToContainTextAsync("Could not copy");
        await text.FillAsync("Only this edited draft");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Ask AI", Exact = true }).ClickAsync();
        await Expect(Page.Locator("[data-assistant-textarea]")).ToHaveValueAsync("Only this edited draft");
        await Expect(Page.Locator("[data-assistant-quiz-selector]")).ToHaveValueAsync(quizId);
        Assert.Equal(2, extractions);
        Assert.Equal(0, sent);
    }
}
