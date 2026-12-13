using Microsoft.Playwright;
using Xunit;
using static Microsoft.Playwright.Assertions;

namespace Glosify.BrowserTests;

public sealed partial class PortfolioJourneys
{
    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AnkiSettingsUpdateWithoutReloadingThePage()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await Page.WaitForLoadStateAsync(LoadState.Load);
        await Page.EvaluateAsync("localStorage.setItem('glosify.anki.settingsOpen', 'false')");
        await Page.GotoAsync("/anki");
        await Page.WaitForLoadStateAsync(LoadState.Load);
        await Page.EvaluateAsync("window.ankiDocumentMarker = 'same-document'");
        var settings = AnkiSettings;
        await Expect(settings).ToBeVisibleAsync();

        await settings.GetByRole(AriaRole.Combobox).SelectOptionAsync(new SelectOptionValue { Label = "Portfolio Polish · English" });
        var response = await Page.RunAndWaitForResponseAsync(
            () => settings.GetByRole(AriaRole.Button, new() { Name = "Add to Anki", Exact = true }).ClickAsync(),
            response => response.Request.Method == "POST" && new Uri(response.Url).AbsolutePath == "/api/web/anki/quizzes");
        Assert.Equal(204, response.Status);
        await Expect(AnkiNotice).ToHaveTextAsync("Quiz added to Anki.");
        await Expect(settings).ToBeVisibleAsync();
        await Expect(settings.Locator(".check-list input:checked")).ToHaveCountAsync(1);

        // Searching the settings must keep the currently revealed study card.
        await Page.GetByRole(AriaRole.Button, new() { Name = "Reveal answer for house", Exact = true }).ClickAsync();
        await Expect(Page.Locator(".exercise .answer")).ToBeVisibleAsync();
        await settings.GetByRole(AriaRole.Searchbox).FillAsync("absent");
        await Expect(settings.Locator(".check-list input")).ToHaveCountAsync(0);
        await settings.GetByRole(AriaRole.Searchbox).FillAsync("dom");
        await settings.GetByRole(AriaRole.Searchbox).PressAsync("Enter");
        await Expect(Page).ToHaveURLAsync(new System.Text.RegularExpressions.Regex("search=dom"));
        await Expect(Page.Locator(".exercise .answer")).ToBeVisibleAsync();

        await settings.Locator(".check-list input").UncheckAsync();
        await settings.GetByRole(AriaRole.Button, new() { Name = "Save 1 change", Exact = true }).ClickAsync();
        await Expect(AnkiNotice).ToHaveTextAsync("Removed 1 item from Anki.");
        await Expect(settings.Locator(".check-list input:checked")).ToHaveCountAsync(0);
        await settings.Locator(".check-list input").CheckAsync();
        await settings.GetByRole(AriaRole.Button, new() { Name = "Save 1 change", Exact = true }).ClickAsync();
        await Expect(AnkiNotice).ToHaveTextAsync("Added 1 item to Anki.");

        await settings.GetByRole(AriaRole.Button, new() { Name = "Remove Portfolio Polish from Anki", Exact = true }).ClickAsync();
        await Expect(AnkiNotice).ToHaveTextAsync("Quiz removed from Anki.");
        Assert.Equal("same-document", await Page.EvaluateAsync<string>("window.ankiDocumentMarker"));
        await AssertNoPageErrorsAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AnkiProtectsEditsAcrossCardRequestsNavigationAndFailedSaves()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await LinkPortfolioQuizAsync();
        var word = AnkiSettings.Locator(".check-list input");
        var save = AnkiSettings.GetByRole(AriaRole.Button, new() { Name = "Save 1 change", Exact = true });
        var quizzes = Page.Locator("nav a[href='/quizzes']:visible");
        await word.UncheckAsync();
        await Expect(save).ToBeEnabledAsync();
        await Expect(AnkiSettings.GetByRole(AriaRole.Combobox)).ToBeDisabledAsync();

        var reveal = new TaskCompletionSource<IRoute>(TaskCreationOptions.RunContinuationsAsynchronously);
        await Page.RouteAsync("**/api/web/anki/study?cardId=*", route => reveal.SetResult(route), new() { Times = 1 });
        await AnkiReveal.ClickAsync();
        var revealRequest = await reveal.Task.WaitAsync(TimeSpan.FromSeconds(10));
        await Expect(save).ToBeDisabledAsync();
        await Expect(Page.Locator(".toggle button").First).ToBeDisabledAsync();
        await revealRequest.ContinueAsync();
        await Expect(Page.Locator(".exercise .answer")).ToBeVisibleAsync();
        await Expect(save).ToBeEnabledAsync();

        const string path = "/api/web/anki/items";
        var firstSave = new TaskCompletionSource<IRoute>(TaskCreationOptions.RunContinuationsAsynchronously);
        await Page.RouteAsync("**" + path, route => firstSave.SetResult(route), new() { Times = 1 });
        await save.ClickAsync();
        var update = await firstSave.Task.WaitAsync(TimeSpan.FromSeconds(10));
        await Expect(AnkiSettings.GetByRole(AriaRole.Status)).ToHaveTextAsync("Saving changes…");
        await Expect(Page.Locator(".grades button").First).ToBeDisabledAsync();
        await Expect(word).ToBeDisabledAsync();
        await Expect(save).ToBeDisabledAsync();
        ExpectHttpFailure("PUT", path, 503);
        await update.FulfillAsync(new()
        {
            Status = 503,
            ContentType = "application/problem+json",
            Body = """{"detail":"Try saving again."}""",
        });
        await Expect(AnkiSettings.GetByRole(AriaRole.Alert)).ToContainTextAsync("Try saving again.");
        await Expect(save).ToBeEnabledAsync();
        await Expect(word).Not.ToBeCheckedAsync();

        var warnings = new List<string>();
        Page.Dialog += async (_, dialog) =>
        {
            warnings.Add(dialog.Message);
            await dialog.DismissAsync();
        };
        await quizzes.ClickAsync();
        Assert.Equal("Leave Anki and discard your unsaved changes?", Assert.Single(warnings));
        await Expect(word).Not.ToBeCheckedAsync();
        Assert.True(await Page.EvaluateAsync<bool>("!window.dispatchEvent(new Event('beforeunload', {cancelable: true}))"));

        await save.ClickAsync();
        await Expect(AnkiNotice).ToHaveTextAsync("Removed 1 item from Anki.");
        await Expect(AnkiSettings.GetByRole(AriaRole.Alert)).ToHaveCountAsync(0);
        Assert.True(await Page.EvaluateAsync<bool>("window.dispatchEvent(new Event('beforeunload', {cancelable: true}))"));
        await quizzes.ClickAsync();
        await Expect(Page).ToHaveURLAsync(new System.Text.RegularExpressions.Regex("/quizzes$"));
        Assert.Single(warnings);
        await AssertNoPageErrorsAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AnkiRatingWithLostResponseRetriesTheSameReviewOnlyOnce()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await LinkPortfolioQuizAsync();
        await AnkiReveal.ClickAsync();
        var rate = Page.Locator(".grades button[value=good]");
        const string path = "/api/web/anki/rate";
        var first = new TaskCompletionSource<IRoute>(TaskCreationOptions.RunContinuationsAsynchronously);
        await Page.RouteAsync("**" + path, route => first.SetResult(route), new() { Times = 1 });
        await rate.ClickAsync();
        var original = await first.Task.WaitAsync(TimeSpan.FromSeconds(10));
        await Expect(AnkiSettings.Locator(".check-list input")).ToBeDisabledAsync();
        await Expect(rate).ToBeDisabledAsync();
        // Commit the review, then simulate losing the response on the way back.
        var committed = await original.FetchAsync();
        Assert.Equal(204, committed.Status);
        ExpectRequestFailure("POST", path);
        await original.AbortAsync();

        var retry = Page.GetByRole(AriaRole.Button, new() { Name = "Retry original rating" });
        await Expect(retry).ToBeVisibleAsync();
        await Expect(Page.Locator(".exercise .problem")).ToContainTextAsync("Network error.");
        await Expect(Page.Locator(".exercise .problem button")).ToHaveCountAsync(0);
        var response = await Page.RunAndWaitForResponseAsync(
            () => retry.ClickAsync(),
            response => response.Request.Method == "POST" && new Uri(response.Url).AbsolutePath == path);
        Assert.Equal(204, response.Status);
        Assert.NotNull(original.Request.PostData);
        Assert.Equal(original.Request.PostData, response.Request.PostData);
        await Expect(AnkiDone).ToBeVisibleAsync();
        await Expect(Page.Locator(".anki-today")).ToContainTextAsync("1 reviewed today");
        await AssertNoPageErrorsAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AnkiHistoryNavigationPreservesAPendingEditUntilExplicitDiscard()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await LinkPortfolioQuizAsync();
        var quizzes = Page.Locator("nav a[href='/quizzes']:visible");
        var library = Page.GetByRole(AriaRole.Button, new() { Name = "New Quiz" });
        var word = AnkiSettings.Locator(".check-list input");
        var save = AnkiSettings.GetByRole(AriaRole.Button, new() { Name = "Save 1 change", Exact = true });

        // Both history entries need to be client transitions in one document.
        await quizzes.ClickAsync();
        await Expect(library).ToBeVisibleAsync();
        await WaitForNetworkQuiescenceAsync();
        await Page.Locator("nav a[href='/anki']:visible").ClickAsync();
        await Expect(word).ToBeCheckedAsync();
        await Expect(AnkiReveal).ToBeEnabledAsync();
        await WaitForNetworkQuiescenceAsync();
        await word.UncheckAsync();
        await Expect(save).ToBeEnabledAsync();

        await Page.GoBackAsync();
        await Expect(library).ToBeVisibleAsync();
        await WaitForNetworkQuiescenceAsync();
        await Page.GoForwardAsync();
        await Expect(word).Not.ToBeCheckedAsync();
        await Expect(save).ToBeEnabledAsync();
        await WaitForNetworkQuiescenceAsync();

        var warnings = new List<string>();
        Page.Dialog += async (_, dialog) =>
        {
            warnings.Add(dialog.Message);
            await dialog.AcceptAsync();
        };
        await quizzes.ClickAsync();
        await Expect(library).ToBeVisibleAsync();
        Assert.Equal("Leave Anki and discard your unsaved changes?", Assert.Single(warnings));
        await WaitForNetworkQuiescenceAsync();
        await Page.GoBackAsync();
        await Expect(word).ToBeCheckedAsync();
        await Expect(save).ToHaveCountAsync(0);
        await AssertNoPageErrorsAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AnkiStaleRatingOffersANewReviewInsteadOfReplayingTheOldOne()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await LinkPortfolioQuizAsync();
        await AnkiReveal.ClickAsync();
        const string path = "/api/web/anki/rate";
        ExpectHttpFailure("POST", path, 409);
        await Page.RouteAsync("**" + path, route => route.FulfillAsync(new()
        {
            Status = 409,
            ContentType = "application/problem+json",
            Body = """{"code":"conflict","detail":"This card changed."}""",
        }), new() { Times = 1 });

        await Page.Locator(".grades button[value=good]").ClickAsync();
        var problem = Page.Locator(".exercise .problem");
        await Expect(problem).ToContainTextAsync("Reload the session to continue.");
        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Retry original rating" })).ToHaveCountAsync(0);
        await problem.GetByRole(AriaRole.Button, new() { Name = "Try again" }).ClickAsync();
        await Expect(AnkiReveal).ToBeEnabledAsync();
        await Expect(problem).ToHaveCountAsync(0);
        await Expect(Page.Locator(".anki-today")).ToContainTextAsync("0 reviewed today");
        await AssertNoPageErrorsAsync();
    }
}
