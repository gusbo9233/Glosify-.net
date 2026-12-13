using Glosify.Data;
using Glosify.Models.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Collections.Concurrent;
using System.Net;
using System.Text.RegularExpressions;
using System.Text.Json;
using Microsoft.Playwright;
using Xunit;
using static Microsoft.Playwright.Assertions;

namespace Glosify.BrowserTests;

public sealed partial class PortfolioJourneys : IAsyncLifetime
{
    private static int _nextTestClient;
    private readonly ConcurrentQueue<string> _pageErrors = [];
    private readonly ConcurrentQueue<string> _consoleErrors = [];
    private readonly ConcurrentQueue<string> _responseErrors = [];
    private readonly ConcurrentQueue<ObservedFailedRequest> _requestErrors = [];
    private readonly ConcurrentQueue<string> _scriptResponses = [];
    private readonly ConcurrentDictionary<IRequest, ObservedRequest> _inflightRequests = [];
    private readonly Lock _observedPagesLock = new();
    private readonly HashSet<IPage> _observedPages = [];
    private readonly Lock _expectedFailuresLock = new();
    private readonly List<BrowserFailureExpectation> _expectedFailures = [];
    private string TestClientIp { get; set; } = null!;
    private BrowserTestSettings _settings = null!;
    private IPlaywright? _playwright;
    private IBrowser? _browser;
    private IBrowserContext? _context;
    private string? _tracePath;
    private IPage Page { get; set; } = null!;

    private string BaseUrl => _settings.BaseUri.AbsoluteUri;

    public async Task InitializeAsync()
    {
        _settings = BrowserTestConfiguration.Load();
        await ValidateHandshakeAsync(_settings);

        _playwright = await Playwright.CreateAsync();
        _browser = await _playwright.Chromium.LaunchAsync(new BrowserTypeLaunchOptions
        {
            ExecutablePath = Environment.GetEnvironmentVariable("GLOSIFY_BROWSER_EXECUTABLE_PATH"),
            Headless = true,
        });
        TestClientIp = $"192.0.2.{Interlocked.Increment(ref _nextTestClient)}";
        _context = await NewObservedContextAsync(new BrowserNewContextOptions { BaseURL = BaseUrl });
        if (!string.IsNullOrWhiteSpace(_settings.TraceDirectory))
        {
            var traceDirectory = Path.GetFullPath(_settings.TraceDirectory);
            Directory.CreateDirectory(traceDirectory);
            _tracePath = Path.Combine(
                traceDirectory,
                $"portfolio-journey-{DateTimeOffset.UtcNow:yyyyMMddTHHmmssfff}-{Guid.NewGuid():N}.zip");
            await _context.Tracing.StartAsync(new TracingStartOptions
            {
                Screenshots = true,
                Snapshots = true,
                Sources = true,
            });
        }

        Page = await _context.NewPageAsync();
    }

    private static async Task ValidateHandshakeAsync(BrowserTestSettings settings)
    {
        using var client = new HttpClient { BaseAddress = settings.BaseUri, Timeout = TimeSpan.FromSeconds(10) };
        using var request = new HttpRequestMessage(HttpMethod.Get, "/_test/browser-handshake");
        request.Headers.TryAddWithoutValidation(BrowserTestConfiguration.RunTokenHeader, settings.RunToken);
        using var response = await client.SendAsync(request);
        if (response.StatusCode != HttpStatusCode.NoContent)
        {
            throw new InvalidOperationException(
                $"Browser test handshake failed with HTTP {(int)response.StatusCode}. "
                + "Confirm that the target is the published Glosify app in BrowserTesting and both run tokens match.");
        }
    }

    private async Task<IBrowserContext> NewObservedContextAsync(BrowserNewContextOptions options)
    {
        options.ExtraHTTPHeaders = new Dictionary<string, string> { ["X-Forwarded-For"] = TestClientIp };
        var context = await _browser!.NewContextAsync(options);
        // Local journeys must work offline. Report unexpected third-party requests.
        await context.RouteAsync("**/*", route => new Uri(route.Request.Url).IsLoopback
            ? route.ContinueAsync() : route.AbortAsync());
        context.SetDefaultTimeout(12_000);
        context.Page += (_, page) => ObservePage(page, options.JavaScriptEnabled is false);
        return context;
    }

    private void ObservePage(IPage page, bool scriptsDisabled = false)
    {
        lock (_observedPagesLock)
        {
            if (!_observedPages.Add(page))
                return;
        }

        page.PageError += (_, error) => _pageErrors.Enqueue($"PAGE {page.Url}: {error}");
        page.Console += (_, message) =>
        {
            if (message.Type == "error"
                // Response and RequestFailed provide the exact method, URL, and status for
                // these generic browser messages, including exact expected-failure matching.
                && !IsBrowserNetworkConsoleError(message.Text))
            {
                _consoleErrors.Enqueue($"CONSOLE {page.Url}: {message.Text}");
            }
        };
        page.Request += (_, request) => ObserveRequest(request);
        page.Response += (_, response) => RecordResponse(response);
        page.RequestFinished += (_, request) => CompleteRequest(request);
        page.RequestFailed += (_, request) =>
        {
            // With JS disabled, Chromium blocks the Next script preload by
            // design. Keep all other failures, including CSP errors with JS on.
            var disabledPreload = scriptsDisabled && request.Failure == "csp"
                && request.ResourceType == "script"
                && new Uri(request.Url).AbsolutePath.StartsWith("/_next/static/chunks/", StringComparison.Ordinal);
            if (!disabledPreload) RecordFailedRequest(request);
            CompleteRequest(request);
        };
    }

    private void RecordResponse(IResponse response)
    {
        if (response.Url.Contains(".js", StringComparison.OrdinalIgnoreCase))
            _scriptResponses.Enqueue($"{response.Status} {response.Url}");

        if (response.Status < 400)
            return;

        if (!ConsumeExpectedFailure(BrowserFailureKind.HttpResponse, response.Request, response.Status))
        {
            _responseErrors.Enqueue(
                $"HTTP {response.Status} {response.Request.Method} {response.Url}");
        }
    }

    private void RecordFailedRequest(IRequest request)
    {
        _scriptResponses.Enqueue($"FAILED {request.Method} {request.Url}: {request.Failure}");
        if (!ConsumeExpectedFailure(BrowserFailureKind.RequestFailed, request, status: null))
        {
            var observed = _inflightRequests.TryGetValue(request, out var inflight)
                ? inflight
                : CreateObservedRequest(request);
            _requestErrors.Enqueue(new ObservedFailedRequest(
                request.Frame.Page,
                observed.InitiatorUrl,
                request.ResourceType,
                $"FAILED {request.Method} {request.Url}: {request.Failure}",
                request.Failure));
        }
    }

    private void CompleteRequest(IRequest request)
    {
        if (_inflightRequests.TryRemove(request, out var completed))
            completed.Completion.TrySetResult();
    }

    private void ObserveRequest(IRequest request)
    {
        _inflightRequests.TryAdd(request, CreateObservedRequest(request));
    }

    private static ObservedRequest CreateObservedRequest(IRequest request)
    {
        request.Headers.TryGetValue("referer", out var initiatorUrl);
        return new ObservedRequest(
            initiatorUrl ?? request.Frame.Url,
            new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously));
    }

    private static bool IsSupersededNavigationAbort(ObservedFailedRequest request) =>
        string.Equals(request.Failure, "net::ERR_ABORTED", StringComparison.Ordinal)
        // Limit the exception to document-owned resources. Failed fetch/XHR requests
        // remain fatal unless the journey registered their exact method and path.
        && request.ResourceType is "stylesheet" or "script" or "image" or "media" or "font" or "texttrack" or "manifest"
        && Uri.TryCreate(request.InitiatorUrl, UriKind.Absolute, out var initiator)
        && Uri.TryCreate(request.Page.Url, UriKind.Absolute, out var currentPage)
        && Uri.Compare(
            initiator,
            currentPage,
            UriComponents.SchemeAndServer | UriComponents.PathAndQuery,
            UriFormat.Unescaped,
            StringComparison.OrdinalIgnoreCase) != 0;

    private static bool IsBrowserNetworkConsoleError(string message) =>
        message.StartsWith(
            "Failed to load resource: the server responded with a status of",
            StringComparison.Ordinal)
        || message.StartsWith("Failed to load resource: net::ERR_", StringComparison.Ordinal);

    private async Task WaitForNetworkQuiescenceAsync()
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        try
        {
            while (true)
            {
                var pending = _inflightRequests.Values.Select(request => request.Completion.Task).ToArray();
                if (pending.Length == 0)
                {
                    // Let request callbacks already queued by Playwright run before declaring
                    // the context quiet. Any request that starts during disposal is still
                    // observed and its failure is collected in the final snapshot below.
                    await Task.Yield();
                    if (_inflightRequests.IsEmpty)
                        return;
                    continue;
                }

                await Task.WhenAll(pending).WaitAsync(timeout.Token);
            }
        }
        catch (OperationCanceledException) when (timeout.IsCancellationRequested)
        {
            var pending = _inflightRequests.Keys
                .Select(request => $"{request.Method} {request.Url}")
                .Order(StringComparer.Ordinal)
                .ToArray();
            throw new TimeoutException(
                $"Browser network did not become idle. Pending requests:{Environment.NewLine}"
                + string.Join(Environment.NewLine, pending));
        }
    }

    public async Task DisposeAsync()
    {
        var failures = new List<string>();
        if (_context is not null)
        {
            try
            {
                await WaitForNetworkQuiescenceAsync();
            }
            catch (Exception ex)
            {
                failures.Add($"Could not reach browser network quiescence: {ex.Message}");
            }

            if (_tracePath is not null)
            {
                try
                {
                    await _context.Tracing.StopAsync(new TracingStopOptions { Path = _tracePath });
                }
                catch (Exception ex)
                {
                    failures.Add($"Could not save Playwright trace '{_tracePath}': {ex.Message}");
                }
            }

            try
            {
                await _context.DisposeAsync();
            }
            catch (Exception ex)
            {
                failures.Add($"Could not dispose browser context: {ex.Message}");
            }
        }

        if (_browser is not null)
        {
            try
            {
                await _browser.DisposeAsync();
            }
            catch (Exception ex)
            {
                failures.Add($"Could not dispose browser: {ex.Message}");
            }
        }

        _playwright?.Dispose();
        failures.AddRange(SnapshotBrowserFailures(includeUnmetExpectations: true));
        Assert.True(
            failures.Count == 0,
            $"Browser diagnostics:{Environment.NewLine}{string.Join(Environment.NewLine, failures)}");
    }

    private async Task AssertLanguageCatalogSupportsSearchKeyboardMobileAndNoJavaScriptSelectionAsync()
    {
        await Page.GotoAsync("/languages?returnUrl=%2Fquizzes");
        await WaitForWorkspaceAsync();
        var cards = Page.Locator("button.language-card");
        await Expect(cards).ToHaveCountAsync(Glosify.Services.Language.QuizLanguageCatalog.All.Count);

        var search = Page.GetByLabel("Find a mode or language");
        await search.FillAsync("Freestyle");
        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Freestyle", Exact = true })).ToBeVisibleAsync();
        await search.FillAsync("not-a-language");
        await Expect(Page.Locator(".empty.panel")).ToBeVisibleAsync();
        await search.FillAsync("Portuguese");
        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Portuguese (Brazil)", Exact = true })).ToBeVisibleAsync();
        await search.FillAsync("العربية");
        await search.PressAsync("ArrowDown");
        var arabic = Page.GetByRole(AriaRole.Button, new() { Name = "Arabic", Exact = true });
        await Expect(arabic).ToBeFocusedAsync();

        await Page.SetViewportSizeAsync(390, 844);
        var box = await arabic.BoundingBoxAsync();
        Assert.NotNull(box);
        Assert.True(box.Width <= 390);
        await arabic.PressAsync("Enter");
        await Expect(Page).ToHaveURLAsync(new Regex("/Quizzes$", RegexOptions.IgnoreCase));

        await WaitForWorkspaceAsync();
        var state = await _context!.StorageStateAsync();
        await using var noJavaScriptContext = await NewObservedContextAsync(new BrowserNewContextOptions
        {
            BaseURL = BaseUrl,
            JavaScriptEnabled = false,
            StorageState = state,
            ViewportSize = new ViewportSize { Width = 390, Height = 844 },
        });
        var noJavaScriptPage = await noJavaScriptContext.NewPageAsync();
        await noJavaScriptPage.GotoAsync("/languages?returnUrl=%2Fquizzes");
        await noJavaScriptPage.GetByRole(AriaRole.Button, new() { Name = "Serbian (Latin)", Exact = true })
            .PressAsync("Enter");
        await Expect(noJavaScriptPage).ToHaveURLAsync(new Regex("/Quizzes$", RegexOptions.IgnoreCase));
        await noJavaScriptPage.Locator("nav a[href='/settings']:visible").ClickAsync();
        await Expect(noJavaScriptPage.GetByRole(AriaRole.Button, new() { Name = "Log out", Exact = true })).ToBeVisibleAsync();
        var displayLanguage = noJavaScriptPage.Locator(".preferences select[name='culture']");
        await Expect(displayLanguage).ToBeVisibleAsync();
        await displayLanguage.SelectOptionAsync("sv-SE");
        await noJavaScriptPage.GetByRole(AriaRole.Button, new() { Name = "Change language", Exact = true }).ClickAsync();
        await Expect(noJavaScriptPage.Locator("html")).ToHaveAttributeAsync("lang", "sv-SE");
        var currentLanguage = noJavaScriptPage.Locator(".preferences a[href='/languages'] strong");
        await Expect(currentLanguage).ToHaveTextAsync("serbiska (latinska)");
        await displayLanguage.SelectOptionAsync("en-GB");
        await noJavaScriptPage.Locator(".preferences form[action='/display-language'] button[type=submit]").ClickAsync();
        await Expect(noJavaScriptPage.Locator("html")).ToHaveAttributeAsync("lang", "en-GB");
        await Expect(currentLanguage).ToHaveTextAsync("Serbian (Latin)");
        // For consecutive form POSTs to the same URL with scripts disabled,
        // verify the final document itself before draining observed requests.
        await noJavaScriptPage.WaitForFunctionAsync("document.readyState === 'complete'");
        await WaitForNetworkQuiescenceAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AccountUsageShowsCurrentCountsAndAllowsHistoryDeletion()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await Page.GotoAsync("/account/usage");
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Account usage" })).ToBeVisibleAsync();
        var row = Page.Locator("tbody tr").Filter(new() { HasTextRegex = new Regex("^quizzes", RegexOptions.IgnoreCase) });
        await Expect(row.GetByRole(AriaRole.Cell).Nth(0)).ToHaveTextAsync("1");
        await Expect(row.GetByRole(AriaRole.Cell).Nth(1)).ToHaveTextAsync("0");
        await Expect(row.GetByRole(AriaRole.Cell).Nth(2)).ToHaveTextAsync("1,000");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Delete practice history" }).ClickAsync();
        await Page.GetByRole(AriaRole.Dialog).GetByRole(AriaRole.Button, new() { Name = "Delete", Exact = true }).ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Dialog)).ToHaveCountAsync(0);
        await Expect(Page).ToHaveURLAsync(new Regex("/account/usage$", RegexOptions.IgnoreCase));
        await Expect(row.GetByRole(AriaRole.Cell).Nth(0)).ToHaveTextAsync("1");
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task SocialOnlyRegistrationPreservesExistingPasswordLoginAndProtectedRedirect()
    {
        const string protectedPath = "/quizzes/11111111-1111-1111-1111-111111111111/settings";
        await Page.GotoAsync(protectedPath);
        await Expect(Page).ToHaveURLAsync(new Regex("/login", RegexOptions.IgnoreCase));
        Assert.Contains(protectedPath, Uri.UnescapeDataString(Page.Url));

        await Page.GotoAsync("/Account/Register");
        await Expect(Page.Locator("input[type=password]")).ToHaveCountAsync(0);
        var credentials = await RegisterAsync();
        await AssertLanguageCatalogSupportsSearchKeyboardMobileAndNoJavaScriptSelectionAsync();
        await Page.GotoAsync("/settings");
        await WaitForWorkspaceAsync();
        await Expect(Page.Locator(".preferences")).ToContainTextAsync(credentials.Email);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Log out" }).ClickAsync();
        await Expect(Page).ToHaveURLAsync(new Regex("/$"));
        await WaitForWorkspaceAsync();

        await Page.GotoAsync("/account/usage");
        await Expect(Page).ToHaveURLAsync(new Regex("/login", RegexOptions.IgnoreCase));
        await Page.GetByLabel("Email Address").FillAsync(credentials.Email);
        await Page.GetByLabel("Password", new() { Exact = true }).FillAsync(credentials.Password);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Log In" }).ClickAsync();
        await Expect(Page).ToHaveURLAsync(new Regex("/account/usage$"));
        await WaitForWorkspaceAsync();
        var mobileMenu = Page.Locator(".topbar > button.mobile");
        await Expect(mobileMenu).ToHaveAttributeAsync("aria-expanded", "false");
        await mobileMenu.ClickAsync();
        await Expect(Page.Locator(".mobile-rail")).ToBeVisibleAsync();
        await Page.Locator(".mobile-rail a[href='/settings']").ClickAsync();
        await Expect(Page.Locator(".preferences")).ToContainTextAsync(credentials.Email);
        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Log out", Exact = true })).ToBeVisibleAsync();
    }

    private ILocator AnkiSettings => Page.Locator("#anki-settings");
    private ILocator AnkiToggle => Page.Locator("button[aria-controls=anki-settings]");
    private ILocator AnkiReveal => Page.GetByRole(AriaRole.Button, new() { NameRegex = new Regex("^Reveal answer for ") });
    private ILocator AnkiDone => Page.GetByRole(AriaRole.Heading, new() { Name = "You’re done for now" });
    private ILocator AnkiNotice => Page.Locator(".toast[role=status]");

    private async Task LinkPortfolioQuizAsync()
    {
        await WaitForWorkspaceAsync();
        await Page.GotoAsync("/anki");
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Your Anki collection is empty" })).ToBeVisibleAsync();
        await AnkiSettings.GetByRole(AriaRole.Combobox).SelectOptionAsync(new SelectOptionValue { Label = "Portfolio Polish · English" });
        await AnkiSettings.GetByRole(AriaRole.Button, new() { Name = "Add to Anki", Exact = true }).ClickAsync();
        await Expect(AnkiNotice).ToHaveTextAsync("Quiz added to Anki.");
        await Expect(AnkiSettings.GetByRole(AriaRole.Link)).ToHaveTextAsync("Portfolio Polish");
        await Expect(AnkiSettings.GetByRole(AriaRole.Checkbox, new() { NameRegex = new Regex("dom") })).ToBeCheckedAsync();
        await Expect(AnkiReveal).ToBeEnabledAsync();
        await WaitForWorkspaceAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AnkiKeyboard_NumberKeysSubmitTheFourRatings()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await AddWordAsync("kot", "cat");
        await AddWordAsync("pies", "dog");
        await LinkPortfolioQuizAsync();
        await AnkiToggle.ClickAsync();

        foreach (var (key, rating) in new[] { ("1", "again"), ("2", "hard"), ("3", "good"), ("4", "easy") })
        {
            await Expect(AnkiReveal).ToBeEnabledAsync();
            await AnkiReveal.FocusAsync();
            await Page.Keyboard.PressAsync("Space");
            await Expect(Page.Locator(".exercise .answer")).ToBeVisibleAsync();
            await Expect(Page.Locator(".grades kbd")).ToHaveTextAsync(new[] { "1", "2", "3", "4" });
            if (key == "1" && _settings.TraceDirectory is { } directory)
            {
                await Page.ScreenshotAsync(new PageScreenshotOptions { Path = Path.Combine(directory, "anki-rating-shortcuts.png"), Animations = ScreenshotAnimations.Disabled });
                await Page.SetViewportSizeAsync(390, 844);
                await Page.Locator(".grades").ScrollIntoViewIfNeededAsync();
                await Page.ScreenshotAsync(new PageScreenshotOptions { Path = Path.Combine(directory, "anki-rating-shortcuts-mobile.png"), Animations = ScreenshotAnimations.Disabled });
            }
            var request = await Page.RunAndWaitForRequestAsync(
                () => Page.Keyboard.PressAsync(key),
                request => request.Method == "POST" && new Uri(request.Url).AbsolutePath == "/api/web/anki/rate");
            Assert.Equal(rating, JsonSerializer.Deserialize<JsonElement>(request.PostData!).GetProperty("rating").GetString());
            await Expect(Page.Locator(".exercise .answer")).ToHaveCountAsync(0);
        }

        await Expect(AnkiDone).ToBeVisibleAsync();
        await AssertNoPageErrorsAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AnkiAgain_ReturnsAfterOtherCardsWithoutWaiting()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await AddWordAsync("kot", "cat");
        await LinkPortfolioQuizAsync();
        await AnkiToggle.ClickAsync();

        var prompt = Page.Locator(".exercise h1");
        var firstPrompt = await prompt.InnerTextAsync();
        await AnkiReveal.ClickAsync();
        await Expect(Page.Locator("button[name=rating][value=again]")).ToContainTextAsync("Now");
        await Page.Locator("button[name=rating][value=again]").ClickAsync();
        await Expect(prompt).Not.ToHaveTextAsync(firstPrompt);
        await AnkiReveal.ClickAsync();
        await Page.Locator("button[name=rating][value=easy]").ClickAsync();
        await Expect(prompt).ToHaveTextAsync(firstPrompt);

        await Page.ReloadAsync();
        await Expect(prompt).ToHaveTextAsync(firstPrompt);
        await AnkiReveal.ClickAsync();
        await Page.Locator("button[name=rating][value=again]").ClickAsync();
        await Expect(AnkiReveal).ToBeVisibleAsync();
        await Expect(prompt).ToHaveTextAsync(firstPrompt);
        await AnkiReveal.ClickAsync();
        await Page.Locator("button[name=rating][value=easy]").ClickAsync();
        await Expect(AnkiDone).ToBeVisibleAsync();
        await AssertNoPageErrorsAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AnkiDrawer_KeepsQuizAndWordControlsVisible()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await LinkPortfolioQuizAsync();
        await Expect(AnkiSettings.Locator("input[type=number]")).ToHaveCountAsync(0);
        await Expect(AnkiSettings.GetByRole(AriaRole.Combobox)).ToBeVisibleAsync();
        await Expect(AnkiSettings.Locator(".check-list input:checked")).ToHaveCountAsync(1);
        var word = AnkiSettings.Locator(".check-list label").First;
        foreach (var (width, height, label) in new[] { (1280, 720, "desktop"), (390, 844, "mobile") })
        {
            await Page.SetViewportSizeAsync(width, height);
            // Let navigation initialize for this viewport before measuring the drawer.
            await Page.ReloadAsync();
            await WaitForWorkspaceAsync();
            var bounds = (await word.BoundingBoxAsync())!;
            Assert.True(bounds.Y < height, "The word picker should start in the initial drawer viewport.");
            await word.ScrollIntoViewIfNeededAsync();
            bounds = (await word.BoundingBoxAsync())!;
            // Chromium rounds scrolling to CSS pixels; layout bounds can be fractional.
            Assert.True(bounds.Y >= -1 && bounds.Y + bounds.Height <= height + 1, "Scrolling the drawer should expose the complete word row.");
            if (_settings.TraceDirectory is { } directory)
                await Page.ScreenshotAsync(new PageScreenshotOptions { Path = Path.Combine(directory, $"anki-drawer-{label}.png"), Animations = ScreenshotAnimations.Disabled });
        }
        await AnkiToggle.ClickAsync();
        await Expect(AnkiSettings).ToBeHiddenAsync();
        await Expect(AnkiReveal).ToBeVisibleAsync();
        await Page.ReloadAsync();
        await Expect(AnkiReveal).ToBeVisibleAsync();
        await Expect(AnkiSettings).ToBeHiddenAsync();
        await AssertNoPageErrorsAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task CreateQuizAddWordAndStartPractice()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();

        await Page.GetByRole(AriaRole.Link, new() { NameRegex = new Regex("Start Quiz", RegexOptions.IgnoreCase) }).ClickAsync();
        var reverse = Page.Locator("fieldset").Filter(new() { HasText = "Practice Direction" }).Locator("button").Last;
        await reverse.ClickAsync();
        await Expect(reverse).ToHaveAttributeAsync("aria-pressed", "true");
        await Expect(Page.Locator(".config-grid")).Not.ToContainTextAsync("Anki");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Start Quiz" }).ClickAsync();
        await Expect(Page).ToHaveURLAsync(new Regex("/practice/flashcards/"));
        var prompt = Page.Locator(".exercise .prompt");
        var reveal = Page.GetByRole(AriaRole.Button, new() { NameRegex = new Regex("Show Answer") });
        await Expect(prompt.Locator("h1")).ToHaveTextAsync("dom");
        await Expect(Page.Locator(".exercise .answer")).ToHaveCountAsync(0);
        await Expect(reveal.Locator("[data-tts]")).ToHaveCountAsync(0);
        var pronunciation = prompt.Locator("button[data-tts]");
        await Expect(pronunciation).ToHaveAttributeAsync("aria-pressed", "false");
        await Expect(pronunciation).ToHaveAttributeAsync("data-tts-lang", "Polish");
        await pronunciation.FocusAsync();
        await Expect(pronunciation).ToBeFocusedAsync();
        await AssertPronunciationFollowsWordAsync(prompt);
        await reveal.ClickAsync();
        await Expect(Page.Locator(".exercise .answer h2")).ToHaveTextAsync("house");
        await Expect(pronunciation).ToBeVisibleAsync();
        await Expect(Page.Locator(".exercise .answer button[data-tts]")).ToHaveCountAsync(0);
        await Page.SetViewportSizeAsync(390, 844);
        await AssertPronunciationFollowsWordAsync(prompt);
        await Expect(Page.Locator(".exercise button kbd")).ToHaveTextAsync(new[] { "1", "4" });
        var again = await RateAsync("1");
        Assert.EndsWith("rating=again", again.Url);
        await Expect(Page.Locator(".results")).ToBeVisibleAsync();
        await Page.GetByRole(AriaRole.Button, new() { Name = "Retry missed answers only", Exact = true }).ClickAsync();
        await reveal.ClickAsync();
        await Expect(Page.Locator(".exercise button kbd")).ToHaveTextAsync(new[] { "1", "4" });
        var good = await RateAsync("4");
        Assert.EndsWith("rating=good", good.Url);
        await Expect(Page.Locator(".results .score")).ToHaveTextAsync("100%");
        await AssertNoPageErrorsAsync();

        Task<IRequest> RateAsync(string key) => Page.RunAndWaitForRequestAsync(
            () => Page.Keyboard.PressAsync(key),
            request => request.Method == "POST" && new Uri(request.Url).AbsolutePath.EndsWith("/0/rate", StringComparison.Ordinal));
    }

    private static async Task AssertPronunciationFollowsWordAsync(ILocator row)
    {
        // Focus and reveal animate the card. Separate protocol calls can measure
        // different layout frames, especially while fonts finish loading.
        var edges = await row.EvaluateAsync<double[]>("""
            async row => {
                await document.fonts.ready;
                await Promise.all(row.closest('.exercise').getAnimations().map(animation => animation.finished));
                const word = row.querySelector('h1,h2').getBoundingClientRect();
                const speaker = row.querySelector('button[data-tts]').getBoundingClientRect();
                return [word.right, speaker.left];
            }
            """).WaitAsync(TimeSpan.FromSeconds(5));
        Assert.True(edges[0] <= edges[1],
            $"The pronunciation button must follow the word without overlap: word right={edges[0]}, button left={edges[1]}.");
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task QuizDialogTrapsFocusClosesWithEscapeAndRestoresItsTrigger()
    {
        await RegisterAndSelectPolishAsync();
        var assistantToggle = Page.Locator("[data-assistant-toggle]");
        var assistantWindow = Page.Locator("[data-assistant-window]");
        await assistantToggle.ClickAsync();
        await Expect(assistantWindow).ToBeVisibleAsync();
        await Expect(assistantWindow.Locator("[data-assistant-submit]")).ToBeEnabledAsync();
        await Page.Keyboard.PressAsync("Escape");
        await Expect(assistantWindow).ToBeHiddenAsync();

        var trigger = Page.GetByRole(AriaRole.Button, new() { Name = "New Collection", Exact = true });
        await trigger.FocusAsync();
        await trigger.PressAsync("Enter");

        var dialog = Page.GetByRole(AriaRole.Dialog, new() { Name = "Create New Collection", Exact = true });
        var name = dialog.GetByLabel("Collection Name", new() { Exact = true });
        var create = dialog.GetByRole(AriaRole.Button, new() { Name = "Create Collection", Exact = true });
        await Expect(dialog).ToBeVisibleAsync();
        await Expect(name).ToBeFocusedAsync();

        var close = dialog.GetByRole(AriaRole.Button, new() { Name = "Close", Exact = true });
        await Page.Keyboard.PressAsync("Shift+Tab");
        await Expect(close).ToBeFocusedAsync();
        await Page.Keyboard.PressAsync("Shift+Tab");
        await Expect(create).ToBeFocusedAsync();
        await Page.Keyboard.PressAsync("Tab");
        await Expect(close).ToBeFocusedAsync();
        await Page.Keyboard.PressAsync("Tab");
        await Expect(name).ToBeFocusedAsync();

        await Page.Keyboard.PressAsync("Escape");
        await Expect(dialog).ToBeHiddenAsync();
        await Expect(assistantWindow).ToBeHiddenAsync();
        await Expect(assistantToggle).ToHaveAttributeAsync("aria-expanded", "false");
        await Expect(trigger).ToBeFocusedAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task QuizDropRecoversFromHttpAndNetworkFailures()
    {
        await RegisterAndSelectPolishAsync();
        await Page.GetByRole(AriaRole.Button, new() { Name = "New Collection", Exact = true }).ClickAsync();
        await Page.GetByLabel("Collection Name", new() { Exact = true }).FillAsync("Drop target");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Create Collection", Exact = true }).Last.ClickAsync();

        await Expect(Page).ToHaveURLAsync(new Regex("/Quizzes$", RegexOptions.IgnoreCase));
        await Page.GetByRole(AriaRole.Button, new() { Name = "New Quiz", Exact = true }).ClickAsync();
        await Page.GetByLabel("Quiz Name", new() { Exact = true }).FillAsync("Movable quiz");
        await Page.Locator("select[name=sourceLanguage]")
            .SelectOptionAsync(new SelectOptionValue { Label = "English" });
        await Page.GetByRole(AriaRole.Button, new() { Name = "Create Quiz", Exact = true }).Last.ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Movable quiz", Level = 1, Exact = true })).ToBeVisibleAsync();
        var id = new Uri(Page.Url).Segments.Last();
        await Page.GotoAsync("/quizzes");
        await WaitForWorkspaceAsync();
        var attempts = 0;
        var path = $"/api/web/quizzes/{id}/collection";
        await Page.RouteAsync("**" + path, async route =>
        {
            attempts++;
            if (attempts == 1)
            {
                await route.FulfillAsync(new RouteFulfillOptions
                {
                    Status = 503,
                    ContentType = "application/problem+json",
                    Body = """{"detail":"Moving is temporarily unavailable."}""",
                });
            }
            else if (attempts == 2) await route.AbortAsync();
            else await route.ContinueAsync();
        });
        var card = Page.Locator("article[draggable]").Filter(new() { HasText = "Movable quiz" });
        var target = Page.Locator(".folder-grid .link-panel").Filter(new() { HasText = "Drop target" });
        var message = Page.Locator(".problem[role=alert]");
        ExpectHttpFailure("PUT", path, 503);
        await card.DragToAsync(target);
        await Expect(message).ToContainTextAsync("Moving is temporarily unavailable.");
        await Expect(card).ToBeVisibleAsync();

        ExpectRequestFailure("PUT", path);
        await card.DragToAsync(target);
        await Expect(message).ToContainTextAsync("Could not move that quiz.");
        await Expect(card).ToBeVisibleAsync();

        await card.DragToAsync(target);
        await Expect(card).ToHaveCountAsync(0);
        await Expect(message).ToHaveCountAsync(0);
        await target.GetByRole(AriaRole.Link).ClickAsync();
        await Expect(card).ToBeVisibleAsync();
        Assert.Equal(3, attempts);
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task PreviewAndImportExternalAiJsonHierarchy()
    {
        await RegisterAndSelectPolishAsync();
        await Page.GetByRole(AriaRole.Button, new() { Name = "Import JSON", Exact = true }).First.ClickAsync();
        const string json = """
            {
              "version": 1,
              "source_language": "English",
              "quizzes": [{
                "name": "Imported root quiz",
                "words": [{ "word": "dom", "translation": "house" }],
                "sentences": []
              }],
              "collections": [{
                "name": "Imported travel",
                "quizzes": [{
                  "name": "Imported station",
                  "words": [],
                  "sentences": [{ "text": "Gdzie jest pociąg?", "translation": "Where is the train?" }]
                }],
                "collections": [{ "name": "Imported empty child", "quizzes": [], "collections": [] }]
              }]
            }
            """;
        await Page.GetByLabel("2. Paste generated JSON").FillAsync(json);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Preview JSON" }).ClickAsync();

        var preview = Page.Locator("[role=dialog] section").Filter(new() { HasText = "Import preview" });
        await Expect(preview).ToBeVisibleAsync();
        await Expect(preview).ToContainTextAsync("Imported root quiz");
        await Expect(preview).ToContainTextAsync("Imported travel");
        await Expect(preview).ToContainTextAsync("2 quizzes");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Import everything" }).ClickAsync();

        await Expect(Page).ToHaveURLAsync(new Regex("/Quizzes$", RegexOptions.IgnoreCase));
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Imported root quiz" })).ToBeVisibleAsync();
        await Page.GetByRole(AriaRole.Link, new() { NameRegex = new Regex("Imported travel") }).ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Imported station" })).ToBeVisibleAsync();
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Imported empty child" })).ToBeVisibleAsync();
        await AssertNoPageErrorsAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AddQuizToAnkiStudyAndSwitchDirection()
    {
        await RegisterAndSelectPolishAsync();
        await CreateQuizWithWordAsync();
        await LinkPortfolioQuizAsync();
        await Expect(Page.Locator(".exercise .prompt button")).ToHaveCountAsync(0);
        await Expect(Page.Locator(".exercise .answer")).ToHaveCountAsync(0);

        await Page.GetByRole(AriaRole.Button, new() { Name = "Reveal answer for house", Exact = true }).ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "house", Exact = true })).ToBeVisibleAsync();
        await Expect(Page.Locator(".answer h2")).ToHaveTextAsync("dom");
        await Page.GetByRole(AriaRole.Button, new() { NameRegex = new Regex("good", RegexOptions.IgnoreCase) }).ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "You’re done for now" })).ToBeVisibleAsync();
        await Expect(Page.Locator(".anki-today")).ToContainTextAsync("1 reviewed today");
        await Expect(Page.Locator(".anki-today")).ToContainTextAsync("100% retention");

        await Page.Locator("details.stats summary").ClickAsync();
        await Expect(Page.Locator("details.stats .chart")).ToHaveCountAsync(2);
        // The other direction is a separate track with a new card.
        await Page.Locator("main .toggle button[aria-pressed=false]").ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Reveal answer for dom", Exact = true })).ToBeVisibleAsync();
        await Expect(Page.Locator(".anki-today")).ToContainTextAsync("0 reviewed today");
        await Expect(Page.Locator(".exercise .prompt button")).ToHaveCountAsync(1);
        await AnkiReveal.ClickAsync();
        await Expect(Page.Locator(".answer h2")).ToHaveTextAsync("house");
        await Expect(Page.Locator(".exercise .answer button")).ToHaveCountAsync(0);
        await AssertNoPageErrorsAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task CreateRenameSwitchAndDeleteAssistantChatsWithoutAi()
    {
        await RegisterAndSelectPolishAsync();
        await Page.Locator("[data-assistant-toggle]").ClickAsync();
        var rows = Page.Locator("[data-assistant-chat-item]");
        var chat = Page.Locator("[data-assistant-pane='chat']");
        var previous = Page.GetByRole(AriaRole.Button, new() { Name = "Previous chats" });
        await Expect(Page.Locator("[data-assistant-panel]")).ToHaveAttributeAsync("data-assistant-initialized", "true");
        await Expect(rows).ToHaveCountAsync(1);
        await Page.GetByRole(AriaRole.Button, new() { Name = "New chat" }).ClickAsync();
        await Expect(rows).ToHaveCountAsync(2);
        await Expect(chat).ToBeVisibleAsync();
        await previous.ClickAsync();
        await rows.First.GetByRole(AriaRole.Button, new() { Name = "Rename chat" }).ClickAsync();
        await Page.GetByLabel("Chat name").FillAsync("Employer demo chat");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Save", Exact = true }).ClickAsync();
        var renamed = rows.Filter(new() { HasText = "Employer demo chat" });
        await Expect(renamed).ToBeVisibleAsync();
        await rows.Filter(new() { HasNotText = "Employer demo chat" }).Locator(".assistant-chat-main").ClickAsync();
        await Expect(chat).ToBeVisibleAsync();
        await previous.ClickAsync();
        await renamed.Locator(".assistant-chat-main").ClickAsync();
        await Expect(chat).ToBeVisibleAsync();
        await previous.ClickAsync();
        await Expect(renamed).ToHaveClassAsync(new Regex("is-active"));
        await renamed.GetByRole(AriaRole.Button, new() { Name = "Delete chat" }).ClickAsync();
        var deletion = await Page.RunAndWaitForResponseAsync(
            () => Page.GetByRole(AriaRole.Button, new() { Name = "Delete", Exact = true }).ClickAsync(),
            response => response.Request.Method == "DELETE"
                && new Uri(response.Url).AbsolutePath.StartsWith("/api/web/assistant/Chats/", StringComparison.Ordinal));
        Assert.Equal(200, deletion.Status);
        await Expect(rows).ToHaveCountAsync(1);
        await Expect(renamed).ToHaveCountAsync(0);
        await Expect(chat).ToBeVisibleAsync();
        await Expect(Page.Locator("[data-assistant-textarea]")).ToBeEditableAsync();
        await AssertNoPageErrorsAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task AssistantApplySelectsReturnedQuizWithoutCallingBearerQuizApi()
    {
        var createdQuizId = Guid.NewGuid();
        var assistantMessageId = Guid.NewGuid();
        var apiQuizRequests = 0;
        var applyAttempts = 0;
        var failContextPatch = false;
        var createdQuiz = new
        {
            id = createdQuizId,
            name = "Travel Polish",
            sourceLanguage = "English",
            targetLanguage = "Polish",
        };
        string? contextPatch = null;
        Page.Request += (_, request) =>
        {
            if (new Uri(request.Url).AbsolutePath.Equals("/api/quizzes", StringComparison.OrdinalIgnoreCase))
                apiQuizRequests++;
        };

        // Old saved proposals remain applicable after the durable-run rewrite.
        await Page.RouteAsync("**/api/web/assistant/Chats/*/History", route => route.FulfillAsync(new()
        {
            ContentType = "application/json",
            Body = JsonSerializer.Serialize(new { messages = new[]
            {
                new
                {
                    id = assistantMessageId,
                    role = "model",
                    text = "I prepared a travel quiz.",
                    toolEvents = Array.Empty<object>(),
                    pendingChanges = new[]
                    {
                        new
                        {
                            kind = "create_quiz",
                            summary = "Create quiz \"Travel Polish\" with 5 words and 5 sentences (English -> Polish)",
                        },
                    },
                    status = "active",
                },
            }}),
        }));
        // Applying the mock proposal must also update the catalog fetched by the UI.
        await Page.RouteAsync("**/api/web/assistant/context-options", route => route.FulfillAsync(new()
        {
            ContentType = "application/json",
            Body = JsonSerializer.Serialize(new
            {
                quizzes = applyAttempts > 1 ? new[] { createdQuiz } : [],
                books = Array.Empty<object>(),
                transcripts = Array.Empty<object>(),
            }),
        }));
        await Page.RouteAsync("**/api/web/assistant/Apply/*", route =>
        {
            applyAttempts++;
            return route.FulfillAsync(new RouteFulfillOptions
            {
                Status = applyAttempts == 1 ? 409 : 200,
                ContentType = applyAttempts == 1 ? "application/problem+json" : "application/json",
                Body = applyAttempts == 1
                    ? JsonSerializer.Serialize(new
                    {
                        status = 409,
                        code = "collection_name_conflict",
                        detail = "The target collection changed. Retry the proposal.",
                    })
                    : JsonSerializer.Serialize(new
                    {
                        applied = 1,
                        createdQuizId,
                        createdQuiz,
                        createdCollectionId = (Guid?)null,
                    }),
            });
        });
        await Page.RouteAsync("**/api/web/assistant/Chats/*", async route =>
        {
            if (!route.Request.Method.Equals("PATCH", StringComparison.OrdinalIgnoreCase))
            {
                await route.ContinueAsync();
                return;
            }

            contextPatch = route.Request.PostData;
            if (failContextPatch)
            {
                ExpectHttpFailure("PATCH", new Uri(route.Request.Url).AbsolutePath, 503);
                await route.FulfillAsync(new RouteFulfillOptions
                {
                    Status = 503,
                    ContentType = "application/problem+json",
                    Body = JsonSerializer.Serialize(new
                    {
                        status = 503,
                        code = "temporarily_unavailable",
                        detail = "Context persistence is temporarily unavailable.",
                    }),
                });
                return;
            }
            var threadId = new Uri(route.Request.Url).Segments.Last().Trim('/');
            await route.FulfillAsync(new RouteFulfillOptions
            {
                Status = 200,
                ContentType = "application/json",
                Body = JsonSerializer.Serialize(new
                {
                    id = threadId,
                    title = "New chat",
                    updatedAt = DateTimeOffset.UtcNow,
                    contextQuizId = createdQuizId,
                    contextQuizName = "Travel Polish",
                    preview = "",
                }),
            });
        });
        await Page.RouteAsync($"**/api/web/quizzes/{createdQuizId}", route => route.FulfillAsync(new RouteFulfillOptions
        {
            Status = 200,
            ContentType = "application/json",
            Body = JsonSerializer.Serialize(new
            {
                quiz = createdQuiz,
                words = Array.Empty<object>(),
                sentences = Array.Empty<object>(),
            }),
        }));

        await RegisterAndSelectPolishAsync();
        await Page.Locator("[data-assistant-toggle]").ClickAsync();
        await Expect(Page.Locator("[data-assistant-pane='chat']")).ToBeVisibleAsync();
        var assistantInput = Page.Locator("[data-assistant-textarea]");
        var assistantSubmit = Page.Locator("[data-assistant-submit]");
        await Expect(assistantInput).ToBeEditableAsync();
        await Expect(assistantSubmit).ToBeEnabledAsync();
        await Expect(Page.Locator("[data-assistant-pending-card]")).ToBeVisibleAsync();

        var pendingCard = Page.Locator("[data-assistant-pending-card]");
        // The card has to name a standard quiz and account for both content types, so an
        // unwanted custom quiz or a silently dropped set of sentences is visible before Apply.
        await Expect(pendingCard).ToContainTextAsync("5 words and 5 sentences");
        await Expect(pendingCard).Not.ToContainTextAsync("custom quiz");
        var applyButton = pendingCard.GetByRole(AriaRole.Button, new() { Name = "Apply", Exact = true });
        var rejectButton = pendingCard.GetByRole(AriaRole.Button, new() { Name = "Reject", Exact = true });
        ExpectHttpFailure("POST", $"/api/web/assistant/Apply/{assistantMessageId}", 409);
        await applyButton.ClickAsync();
        await Expect(Page.Locator(".assistant-message [role=alert]")).ToContainTextAsync("The target collection changed. Retry the proposal.");
        await Expect(applyButton).ToBeEnabledAsync();
        await Expect(rejectButton).ToBeEnabledAsync();

        await applyButton.ClickAsync();

        await Expect(Page.Locator("[data-assistant-quiz-selector]")).ToHaveValueAsync(createdQuizId.ToString());
        await Expect(Page.Locator($"[data-assistant-quiz-selector] option[value='{createdQuizId}']"))
            .ToHaveTextAsync("Travel Polish (English → Polish)");
        await Expect(Page.Locator("[data-assistant-status]")).ToContainTextAsync("Quiz created.");
        Assert.NotNull(contextPatch);
        using (var patchJson = JsonDocument.Parse(contextPatch))
        {
            Assert.Equal(createdQuizId, patchJson.RootElement.GetProperty("contextQuizId").GetGuid());
            Assert.True(patchJson.RootElement.GetProperty("updateContext").GetBoolean());
        }
        Assert.Equal(0, apiQuizRequests);

        failContextPatch = true;
        await Page.Locator("[data-assistant-quiz-selector]").SelectOptionAsync("");
        await Expect(Page.Locator("[data-assistant-status]")).ToContainTextAsync("Could not save chat context");

        await Page.GetByRole(AriaRole.Link, new() { Name = "Travel Polish" }).ClickAsync();
        await Expect(Page).ToHaveURLAsync(new Regex($"/quizzes/{createdQuizId}$", RegexOptions.IgnoreCase));
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Travel Polish" })).ToBeVisibleAsync();
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task SwedishDisplayLanguagePersistsAcrossNavigationReloadMobileAndSignIn()
    {
        await Page.GotoAsync("/");
        await WaitForWorkspaceAsync();
        await Page.GetByLabel("Display language").SelectOptionAsync("sv-SE");
        await Expect(Page.Locator("html")).ToHaveAttributeAsync("lang", "sv-SE");
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Gör nya ord till riktiga samtal." })).ToBeVisibleAsync();
        await WaitForWorkspaceAsync();
        await Page.ReloadAsync();
        await WaitForWorkspaceAsync();
        await Expect(Page.Locator("html")).ToHaveAttributeAsync("lang", "sv-SE");

        await Page.SetViewportSizeAsync(390, 844);
        await Expect(Page.Locator(".topbar > button.mobile")).ToHaveAttributeAsync("aria-expanded", "false");
        await OpenAppSettingsAsync();
        var mobileSelector = Page.Locator(".preferences").GetByLabel("Visningsspråk");
        await Expect(mobileSelector).ToBeVisibleAsync();
        Assert.NotNull(await mobileSelector.BoundingBoxAsync());

        var email = $"sv-e2e-{Guid.NewGuid():N}@example.test";
        const string password = "Portfolio!123";
        await SeedExistingAccountAsync(email, password, "sv-SE");
        await Page.GotoAsync("/login");
        await Page.GetByLabel("E-postadress").FillAsync(email);
        await Page.GetByLabel("Lösenord", new() { Exact = true }).FillAsync(password);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Logga in" }).ClickAsync();
        await Expect(Page.Locator("html")).ToHaveAttributeAsync("lang", "sv-SE");

        await WaitForWorkspaceAsync();
        await using var otherDevice = await NewObservedContextAsync(new BrowserNewContextOptions { BaseURL = BaseUrl });
        var signedInPage = await otherDevice.NewPageAsync();
        await signedInPage.GotoAsync("/login");
        await signedInPage.GetByLabel("Email Address").FillAsync(email);
        await signedInPage.GetByLabel("Password", new() { Exact = true }).FillAsync(password);
        await signedInPage.GetByRole(AriaRole.Button, new() { Name = "Log In" }).ClickAsync();
        await Expect(signedInPage.Locator("html")).ToHaveAttributeAsync("lang", "sv-SE");

        await WaitForWorkspaceAsync(signedInPage);
        await signedInPage.GotoAsync("/languages");
        await WaitForWorkspaceAsync(signedInPage);
        await signedInPage.Locator("button[name='language'][value='pl']").ClickAsync();
        await Expect(signedInPage.Locator("figure.globe")).ToHaveAttributeAsync("data-region", "PL");
        await WaitForWorkspaceAsync(signedInPage);
        foreach (var route in new[] { "/", "/quizzes", "/books", "/anki", "/transcripts" })
        {
            await signedInPage.GotoAsync(route);
            await WaitForWorkspaceAsync(signedInPage);
            await Expect(signedInPage.Locator("html")).ToHaveAttributeAsync("lang", "sv-SE");
        }
    }

    [BrowserFact]
    [Trait("Category", "Browser")]
    public async Task EveryDisplayLanguageSwitchesPersistsAndKeepsPublicRoutesAccessible()
    {
        var cultures = new[]
        {
            "en-GB", "sv-SE", "es-419", "pt-BR", "fr-FR", "ja-JP",
            "zh-Hans", "uk-UA", "tr-TR", "id-ID", "vi-VN", "ar",
        };
        await Page.GotoAsync("/");
        foreach (var culture in cultures)
        {
            await WaitForWorkspaceAsync();
            if (await Page.Locator("html").GetAttributeAsync("lang") != culture)
                await Page.Locator(".topbar select[name='culture']").SelectOptionAsync(culture);
            await Expect(Page.Locator("html")).ToHaveAttributeAsync("lang", culture);
            await Expect(Page.Locator("html")).ToHaveAttributeAsync("dir", culture == "ar" ? "rtl" : "ltr");
            await WaitForWorkspaceAsync();
            await Page.ReloadAsync();
            await WaitForWorkspaceAsync();
            await Expect(Page.Locator("html")).ToHaveAttributeAsync("lang", culture);
            await Expect(Page.Locator("html")).ToHaveAttributeAsync("dir", culture == "ar" ? "rtl" : "ltr");
        }

        foreach (var culture in new[] { "es-419", "ja-JP", "uk-UA", "ar" })
        {
            foreach (var suffix in new[] { "", "/privacy", "/terms", "/support" })
            {
                await Page.GotoAsync($"/{culture}{suffix}");
                await WaitForWorkspaceAsync();
                await Expect(Page.Locator("html")).ToHaveAttributeAsync("lang", culture);
                await Expect(Page.Locator("link[rel='canonical']")).ToHaveCountAsync(1);
                await Expect(Page.Locator("link[rel='alternate'][hreflang='x-default']")).ToHaveCountAsync(1);
            }
        }

        await Page.SetViewportSizeAsync(390, 844);
        await Page.GotoAsync("/ar");
        await OpenAppSettingsAsync();
        var selector = Page.Locator(".preferences select[name='culture']");
        await Expect(selector).ToBeVisibleAsync();
        Assert.NotNull(await selector.BoundingBoxAsync());
        Assert.NotEmpty(await Page.ScreenshotAsync(new PageScreenshotOptions { FullPage = true }));
        await AssertNoPageErrorsAsync();
    }

    private async Task OpenAppSettingsAsync()
    {
        await WaitForWorkspaceAsync();
        var menu = Page.Locator(".topbar > button.mobile");
        if (await menu.IsVisibleAsync()) await menu.ClickAsync();
        await Page.Locator(".rail:visible a[href='/settings']").ClickAsync();
        await Expect(Page.Locator(".preferences")).ToBeVisibleAsync();
    }

    private async Task<(string Email, string Password)> RegisterAsync()
    {
        var email = $"e2e-{Guid.NewGuid():N}@example.test";
        const string password = "Portfolio!123";
        await SeedExistingAccountAsync(email, password);
        await Page.GotoAsync("/login");
        await Page.GetByLabel("Email Address").FillAsync(email);
        await Page.GetByLabel("Password", new() { Exact = true }).FillAsync(password);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Log In" }).ClickAsync();
        await Expect(Page).Not.ToHaveURLAsync(new Regex("/login", RegexOptions.IgnoreCase));
        await WaitForWorkspaceAsync();
        return (email, password);
    }

    private static async Task SeedExistingAccountAsync(string email, string password, string? culture = null, string? operatorId = null)
    {
        // The authenticated loopback handshake has already succeeded. Seed the
        // explicit test database directly; production signup stays closed.
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? throw new InvalidOperationException("Browser account fixtures require an explicit test SQL connection.");
        await using var db = new GlosifyContext(new DbContextOptionsBuilder<GlosifyContext>().UseSqlServer(connection).Options);
        var user = new ApplicationUser { UserName = email, NormalizedUserName = email.ToUpperInvariant(),
            Email = email, NormalizedEmail = email.ToUpperInvariant(), EmailConfirmed = true,
            DisplayCulture = culture, SecurityStamp = Guid.NewGuid().ToString() };
        if (operatorId is not null)
        {
            // The test launcher generates this unique Identity id for its disposable SQL database.
            Assert.Equal(Environment.GetEnvironmentVariable("GLOSIFY_BROWSER_ADMIN_USER_ID"), operatorId);
            if (await db.Users.AnyAsync(row => row.Id == operatorId && row.Email == email)) return;
            user.Id = operatorId;
        }
        user.PasswordHash = new PasswordHasher<ApplicationUser>().HashPassword(user, password);
        db.Users.Add(user); await db.SaveChangesAsync();
    }

    // A hard navigation immediately after server rendering can abort the new
    // document's hydration queries. Wait for the language catalog and the other
    // requests observed in that workspace before leaving it in a journey.
    private async Task WaitForWorkspaceAsync(IPage? page = null)
    {
        await (page ?? Page).Locator("body[data-tts-locales]").WaitForAsync(new() { State = WaitForSelectorState.Attached });
        await WaitForNetworkQuiescenceAsync();
    }

    private async Task RegisterAndSelectPolishAsync()
    {
        await RegisterAsync();
        await Page.GotoAsync("/languages");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Polish", Exact = true }).ClickAsync();
        await Expect(Page.Locator(".study-choice")).ToContainTextAsync("Polish");
        await Expect(Page.Locator("figure.globe")).ToHaveAttributeAsync("data-region", "PL");
        await WaitForWorkspaceAsync();
        await Page.GotoAsync("/quizzes");
        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "New Quiz" })).ToBeVisibleAsync();
        await WaitForWorkspaceAsync();
    }

    private async Task CreateQuizWithWordAsync()
    {
        await Page.GetByRole(AriaRole.Button, new() { Name = "New Collection" }).ClickAsync();
        await Page.Locator("input[name=name]").FillAsync("Portfolio collection");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Create Collection" }).ClickAsync();
        await Page.GetByRole(AriaRole.Link, new() { NameRegex = new Regex("Portfolio collection") }).ClickAsync();
        // The parent library already contains an h3 with this text and a New Quiz
        // button. Wait for the collection's own page before opening its dialog.
        await Expect(Page).ToHaveURLAsync(new Regex("/quizzes/collection/[0-9a-f-]+$", RegexOptions.IgnoreCase));
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Portfolio collection", Level = 1, Exact = true })).ToBeVisibleAsync();
        await Page.GetByRole(AriaRole.Button, new() { Name = "New Quiz" }).ClickAsync();
        await Page.Locator("input[name=name]").FillAsync("Portfolio Polish");
        await Page.Locator("select[name=sourceLanguage]").SelectOptionAsync(new SelectOptionValue { Label = "English" });
        await Page.GetByRole(AriaRole.Button, new() { Name = "Create Quiz" }).ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Portfolio Polish", Level = 1, Exact = true })).ToBeVisibleAsync();
        await AddWordAsync("dom", "house");
    }

    private async Task AddWordAsync(string word, string translation)
    {
        await Page.Locator("input[name=word]").FillAsync(word);
        await Page.Locator("input[name=translation]").FillAsync(translation);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Add word" }).ClickAsync();
        await Expect(Page.Locator("article.list-line").Filter(new() { HasText = word }).First).ToContainTextAsync(translation);
    }

    private async Task AssertNoPageErrorsAsync()
    {
        await WaitForNetworkQuiescenceAsync();
        var failures = SnapshotBrowserFailures(includeUnmetExpectations: false);
        Assert.True(
            failures.Count == 0,
            $"Browser errors:{Environment.NewLine}{string.Join(Environment.NewLine, failures)}");
    }

    private void ExpectHttpFailure(string method, string path, int status) =>
        AddExpectedFailure(new BrowserFailureExpectation(
            BrowserFailureKind.HttpResponse,
            method,
            path,
            status));

    private void ExpectRequestFailure(string method, string path) =>
        AddExpectedFailure(new BrowserFailureExpectation(
            BrowserFailureKind.RequestFailed,
            method,
            path,
            Status: null));

    private void AddExpectedFailure(BrowserFailureExpectation expectation)
    {
        if (!expectation.Path.StartsWith("/", StringComparison.Ordinal))
            throw new ArgumentException("Expected browser failure paths must be absolute paths.", nameof(expectation));

        lock (_expectedFailuresLock)
        {
            _expectedFailures.Add(expectation);
        }
    }

    private bool ConsumeExpectedFailure(BrowserFailureKind kind, IRequest request, int? status)
    {
        if (!Uri.TryCreate(request.Url, UriKind.Absolute, out var uri))
            return false;

        lock (_expectedFailuresLock)
        {
            var index = _expectedFailures.FindIndex(expectation =>
                expectation.Kind == kind
                && string.Equals(expectation.Method, request.Method, StringComparison.OrdinalIgnoreCase)
                && string.Equals(expectation.Path, uri.AbsolutePath, StringComparison.Ordinal)
                && expectation.Status == status);
            if (index < 0)
                return false;

            _expectedFailures.RemoveAt(index);
            return true;
        }
    }

    private List<string> SnapshotBrowserFailures(bool includeUnmetExpectations)
    {
        var failures = _pageErrors
            .Concat(_consoleErrors)
            .Concat(_responseErrors)
            .Concat(_requestErrors
                .Where(request => !IsSupersededNavigationAbort(request))
                .Select(request => request.Description))
            .ToList();
        if (!includeUnmetExpectations)
            return failures;

        lock (_expectedFailuresLock)
        {
            failures.AddRange(_expectedFailures.Select(expectation =>
                $"EXPECTED FAILURE DID NOT OCCUR: {expectation}"));
        }

        return failures;
    }

    private enum BrowserFailureKind
    {
        HttpResponse,
        RequestFailed,
    }

    private sealed record BrowserFailureExpectation(
        BrowserFailureKind Kind,
        string Method,
        string Path,
        int? Status)
    {
        public override string ToString() => Status is null
            ? $"{Kind} {Method} {Path}"
            : $"{Kind} {Status} {Method} {Path}";
    }

    private sealed record ObservedRequest(
        string InitiatorUrl,
        TaskCompletionSource Completion);

    private sealed record ObservedFailedRequest(
        IPage Page,
        string InitiatorUrl,
        string ResourceType,
        string Description,
        string? Failure);
}
