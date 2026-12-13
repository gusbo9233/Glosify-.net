using Xunit;
using System.Text.RegularExpressions;
using Microsoft.Playwright;
using static Microsoft.Playwright.Assertions;

namespace Glosify.BrowserTests;

public sealed partial class PortfolioJourneys
{
    [BrowserFact]
    public async Task DisplayLanguageChangesLabelsButPreservesTheLearningLanguageAndNumericOrder()
    {
        await Page.GotoAsync("/sv-SE");
        await WaitForWorkspaceAsync();
        await Page.GotoAsync("/languages");
        await WaitForWorkspaceAsync();
        var search = Page.Locator("main input[type=search]");
        foreach (var term in new[] { "spanska", "Spanish", "Español" })
        {
            await search.FillAsync(term);
            var spanish = Page.Locator("button.language-card[value=es]");
            await Expect(spanish).ToBeVisibleAsync();
            await Expect(spanish).ToHaveAccessibleNameAsync("spanska");
        }
        await Page.Locator("button.language-card[value=es]").ClickAsync();
        await Expect(Page.Locator(".rail.desktop .study-choice")).ToContainTextAsync("spanska");
        await WaitForWorkspaceAsync();
        await Page.GotoAsync("/ar");
        await WaitForWorkspaceAsync();
        await Page.SetViewportSizeAsync(390, 844);
        await Page.GotoAsync("/preview/quiz/sample/settings");
        await Expect(Page.Locator("html")).ToHaveAttributeAsync("dir", "rtl");
        await Expect(Page.Locator("main .config-grid")).ToContainTextAsync("الإسبانية");
        await Expect(Page.Locator("fieldset strong[dir=ltr]")).ToHaveTextAsync("0–100%");
        await Expect(Page.Locator(".key-values dd[dir=ltr]")).ToHaveTextAsync("5 / 5");
        Assert.True(await Page.EvaluateAsync<bool>("document.documentElement.scrollWidth <= innerWidth"));
        await WaitForWorkspaceAsync();
    }

    [BrowserFact]
    public async Task GuestCanBrowsePracticeDismissLoginAndSignInToOwnLibrary()
    {
        var sampleLogin = Page.GetByRole(AriaRole.Button, new() { Name = "Log in to create your own" });
        var reveal = Page.GetByRole(AriaRole.Button, new() { NameRegex = new Regex("Show Answer") });
        var cover = Page.Locator(".book-thumb canvas");
        var progress = Page.Locator(".practice .row.spread small").First;
        foreach (var section in new[] { "Books", "Quiz", "Anki", "Transcripts", "Translations" })
        {
            await Page.GotoAsync($"/{section}");
            await Expect(sampleLogin).ToHaveCountAsync(1);
            if (section == "Anki") await Expect(reveal).ToBeVisibleAsync();
            else await Expect(Page.Locator("main a[href^='/preview/']")).ToBeVisibleAsync();
            if (section == "Books") await Expect(cover).ToHaveClassAsync(new Regex(@"\bis-rendered\b"));
            await WaitForWorkspaceAsync();
        }

        await Page.GotoAsync("/preview/quiz/spanish/practice/typing");
        await Page.Locator("input[name=answer]").FillAsync("hola");
        await Page.Keyboard.PressAsync("Enter");
        var feedback = Page.Locator(".exercise [role=status]");
        await Expect(feedback).ToContainTextAsync("Correct");
        await sampleLogin.ClickAsync();
        var dialog = Page.GetByRole(AriaRole.Dialog);
        await Expect(dialog.GetByRole(AriaRole.Link, new() { Name = "Log in" })).ToBeVisibleAsync();
        await Page.Keyboard.PressAsync("Escape");
        await Expect(feedback).ToContainTextAsync("Correct");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Next", Exact = true }).ClickAsync();
        await Expect(progress).ToHaveTextAsync("2 / 5");
        await WaitForWorkspaceAsync();
        await Page.ReloadAsync();
        await Expect(progress).ToHaveTextAsync("1 / 5");
        await WaitForWorkspaceAsync();
        await Page.GotoAsync("/anki");
        for (var index = 0; index < 5; index++)
        {
            await reveal.ClickAsync();
            await Page.GetByRole(AriaRole.Button, new() { Name = "Got it" }).ClickAsync();
        }
        await Expect(Page.Locator(".results .score")).ToHaveTextAsync("100%");
        await Expect(Page.Locator(".results")).ToContainTextAsync("5 Remembered");
        await WaitForWorkspaceAsync();

        var email = $"guest-{Guid.NewGuid():N}@example.test";
        const string password = "GuestPreview!123";
        await SeedExistingAccountAsync(email, password);
        await Page.GotoAsync("/books");
        await Expect(Page.Locator(".book-tile")).ToContainTextAsync("First words in Spanish");
        await Expect(cover).ToHaveClassAsync(new Regex(@"\bis-rendered\b"));
        await WaitForWorkspaceAsync();
        await Page.GetByRole(AriaRole.Button, new() { Name = "Upload a PDF" }).ClickAsync();
        await dialog.GetByRole(AriaRole.Link, new() { Name = "Log in" }).ClickAsync();
        await Page.GetByLabel("Email Address").FillAsync(email);
        await Page.GetByLabel("Password", new() { Exact = true }).FillAsync(password);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Log In" }).ClickAsync();
        await Expect(Page).ToHaveURLAsync(new Regex("/books$"));
        await Expect(Page.Locator(".user-avatar")).ToHaveAttributeAsync("title", email);
        await Expect(Page.Locator(".book-upload")).ToBeVisibleAsync();
        await Expect(sampleLogin).ToHaveCountAsync(0);
        // The bundled sample is never copied into the signed-in library.
        await Expect(Page.Locator("a[href^='/preview/']")).ToHaveCountAsync(0);
        await Expect(Page.Locator(".book-tile")).ToHaveCountAsync(0);
    }

    [BrowserFact]
    public async Task GuestPracticeShowsOneRestartControl()
    {
        foreach (var url in new[] { "/preview/quiz/sample/practice/typing", "/preview/quiz/sample/practice/flashcards", "/preview/anki/sample" })
        {
            await Page.GotoAsync(url);
            await Expect(Page.Locator(".practice .row.spread small").First).ToHaveTextAsync("1 / 5");
            var restart = Page.GetByRole(AriaRole.Button, new() { Name = "Restart full quiz" });
            await Expect(restart).ToHaveCountAsync(1);
            await restart.ClickAsync();
            await WaitForWorkspaceAsync();
        }
    }

    [BrowserFact]
    public async Task GuestReaderLanguageChoiceStaysLocal()
    {
        await Page.GotoAsync("/preview/books/sample");
        await Page.Locator("[data-translation-language]").SelectOptionAsync("German");
        await Expect(Page.Locator("[data-translation-heading-language]")).ToHaveTextAsync("German");
        await Expect(Page.GetByRole(AriaRole.Dialog)).ToBeHiddenAsync();
        await Expect(Page.GetByText("The language preference could not be saved.")).ToHaveCountAsync(0);
    }

    [BrowserFact]
    public async Task ReaderToolbarsRemainReachableOnMobileDesktopAndRtl()
    {
        await Page.GotoAsync("/preview/books/sample");
        await Expect(Page.Locator("[data-reader-tts]")).ToBeEnabledAsync();
        foreach (var direction in new[] { "ltr", "rtl" })
        {
            await Page.EvaluateAsync("direction => document.documentElement.dir = direction", direction);
            foreach (var width in new[] { 390, 768, 1280, 1920 })
            {
                await Page.SetViewportSizeAsync(width, 844);
                foreach (var selector in new[] { ".reader a[href='/books']", "[data-zoom-out]", "[data-zoom-in]", "[data-reader-tts]", "[data-reader-speech-settings]", "[data-translation-language]" })
                {
                    await Page.Locator(selector).ClickAsync(new() { Trial = true });
                }
            }
        }
    }

    [BrowserFact]
    public async Task ReaderPreservesPartialSelectionForSpeechAndStopsBeforeZooming()
    {
        await Page.GotoAsync("/preview/books/sample");
        var read = Page.Locator("[data-reader-tts]");
        await Expect(read).ToBeEnabledAsync();
        var selected = await Page.EvaluateAsync<string>("""
            () => {
                const node = [...document.querySelectorAll('[data-reader-item-index]')]
                    .map(element => element.firstChild).find(node => node?.nodeType === Node.TEXT_NODE && node.textContent.trim().length >= 4);
                const range = document.createRange();
                range.setStart(node, 1); range.setEnd(node, 3);
                const selection = window.getSelection();
                selection.removeAllRanges(); selection.addRange(range);
                window.readerSpeechProbe = { calls: [], stops: 0, callbacks: null };
                const probe = window.readerSpeechProbe;
                window.GlosifyTts = { ...window.GlosifyTts,
                    playSavedQueue(items, callbacks) {
                        probe.calls.push(items); probe.callbacks = callbacks;
                        callbacks.onStateChange('playing', null);
                        return Promise.resolve({ state: 'completed', error: null });
                    },
                    stop() { probe.stops++; probe.callbacks?.onStateChange('stopped', null); },
                };
                return selection.toString().trim();
            }
            """);
        Assert.False(string.IsNullOrWhiteSpace(selected));
        await Expect(read).ToHaveAttributeAsync("aria-label", "Read selected text aloud");
        var copied = await Page.EvaluateAsync<string>("""
            () => {
                const clipboardData = new DataTransfer();
                document.querySelector('[data-pdf-text-layer]').dispatchEvent(new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true }));
                return clipboardData.getData('text/plain');
            }
            """);
        Assert.Equal(selected, copied);
        await read.ClickAsync();
        Assert.Equal(selected, await Page.EvaluateAsync<string>("readerSpeechProbe.calls[0].map(item => item.text).join(' ')"));
        await Expect(read).ToHaveAttributeAsync("aria-pressed", "true");
        await Page.Locator("[data-zoom-in]").ClickAsync();
        await Expect(read).ToBeEnabledAsync();
        await Expect(read).ToHaveAttributeAsync("aria-pressed", "false");
        Assert.True(await Page.EvaluateAsync<int>("readerSpeechProbe.stops") > 0);
        await Expect(read).ToHaveAttributeAsync("aria-label", "Read this page aloud");
    }

}
