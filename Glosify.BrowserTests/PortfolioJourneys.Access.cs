using System.Net;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Playwright;
using Xunit;
using static Microsoft.Playwright.Assertions;

namespace Glosify.BrowserTests;

public sealed partial class PortfolioJourneys
{
    [BrowserFact]
    public async Task OperationalRequestsReachTheApiOnTheBrowserOrigin()
    {
        using var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
        {
            BaseAddress = _settings.BaseUri,
        };
        using var version = await client.GetAsync("/deployment-version");
        Assert.Equal(HttpStatusCode.OK, version.StatusCode);
        Assert.Equal("text/plain", version.Content.Headers.ContentType?.MediaType);
        Assert.True(version.Headers.CacheControl?.NoStore);
        Assert.False(string.IsNullOrWhiteSpace(await version.Content.ReadAsStringAsync()));

        using var decoder = await client.GetAsync("/js/avatar/meshopt.worker.js");
        decoder.EnsureSuccessStatusCode();
        var decoderPolicy = Assert.Single(decoder.Headers.GetValues("Content-Security-Policy"));
        Assert.Contains("script-src 'self' 'wasm-unsafe-eval'", decoderPolicy);
        Assert.Contains("connect-src 'none'", decoderPolicy);
        Assert.Contains("worker-src 'none'", decoderPolicy);

        // The published test host has payments disabled. An HTML 404 would
        // indicate that the callback fell through to the Next.js page router.
        using var payload = new StringContent("{}", System.Text.Encoding.UTF8, "application/json");
        using var webhook = await client.PostAsync("/Payments/Webhook", payload);
        Assert.Equal(HttpStatusCode.NotFound, webhook.StatusCode);
        Assert.Equal("application/problem+json", webhook.Content.Headers.ContentType?.MediaType);
        using var problem = System.Text.Json.JsonDocument.Parse(await webhook.Content.ReadAsStringAsync());
        Assert.Equal(404, problem.RootElement.GetProperty("status").GetInt32());
        Assert.Equal("not_found", problem.RootElement.GetProperty("code").GetString());
        Assert.False(string.IsNullOrWhiteSpace(problem.RootElement.GetProperty("traceId").GetString()));
    }

    [BrowserFact]
    public async Task PublishedPublicRoutesRenderAllCulturesAndCanonicalAlternatesWithoutScripts()
    {
        using var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
        {
            BaseAddress = _settings.BaseUri,
        };
        client.DefaultRequestHeaders.Add("User-Agent", "Googlebot");
        var robots = await client.GetStringAsync("/robots.txt");
        Assert.Contains($"Sitemap: {new Uri(_settings.BaseUri, "/sitemap.xml")}", robots);
        Assert.Contains("Disallow: /api/", robots);
        Assert.Contains("Disallow: /admin", robots);
        Assert.Contains("Allow: /transcripts/guide", robots);
        var sitemap = XDocument.Parse(await client.GetStringAsync("/sitemap.xml"));
        var urls = sitemap.Descendants().Where(node => node.Name.LocalName == "loc").Select(node => node.Value).ToHashSet();
        Assert.Equal(48, urls.Count);
        foreach (var culture in new[] { "en-GB", "sv-SE", "fr-FR", "es-419", "pt-BR", "zh-Hans", "ja-JP", "ar", "uk-UA", "tr-TR", "id-ID", "vi-VN" })
        {
            foreach (var suffix in new[] { "", "/terms", "/privacy", "/support" })
            {
                var path = culture == "en-GB" ? suffix == "" ? "/" : suffix + "/english" : "/" + culture + suffix;
                var url = new Uri(_settings.BaseUri, path);
                Assert.Contains(url.AbsoluteUri, urls);
                using var response = await client.GetAsync(path);
                Assert.Equal(HttpStatusCode.OK, response.StatusCode);
                Assert.True(response.Headers.CacheControl?.NoStore);
                var html = await response.Content.ReadAsStringAsync();
                Assert.Contains($"lang=\"{culture}\"", html);
                Assert.Contains(culture == "ar" ? "dir=\"rtl\"" : "dir=\"ltr\"", html);
                Assert.Contains("<h1", html);
                Assert.Contains($"rel=\"canonical\" href=\"{url.AbsoluteUri.TrimEnd('/')}\"", html);
                Assert.Equal(13, Regex.Matches(html, "hreflang=\"", RegexOptions.IgnoreCase).Count);
                Assert.Contains("x-default", html);
                if (suffix.Length != 0) Assert.Contains("mailto:browser-tests@example.invalid", html);
                if (culture != "en-GB")
                    Assert.Contains(response.Headers.GetValues("Set-Cookie"), value => value.StartsWith(".AspNetCore.Culture=", StringComparison.Ordinal));
            }
        }

        foreach (var path in new[] { "/sv-FI", "/en-GB/privacy", "/preview/not-a-library/spanish", "/preview/quiz/sample/practice/invalid" })
        {
            using var missing = await client.GetAsync(path);
            Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        }
    }

    [BrowserFact]
    public async Task PublicThemeSpeechAndNavigationRespectGuestAndAccountAccess()
    {
        await Page.GotoAsync("/");
        await WaitForWorkspaceAsync();
        foreach (var path in new[] { "/books", "/quizzes", "/anki", "/translations", "/transcripts", "/languages", "/settings" })
            await Expect(Page.Locator($".rail.desktop a[href='{path}']")).ToBeVisibleAsync();
        foreach (var path in new[] { "/privacy/english", "/terms/english", "/support/english" })
            await Expect(Page.Locator($"footer a[href='{path}']")).ToBeVisibleAsync();

        await Page.Locator(".rail.desktop a[href='/settings']").ClickAsync();
        await Expect(Page.Locator("main a[href*='/login']")).ToBeVisibleAsync();
        await Expect(Page.Locator("a[href='/admin']")).ToHaveCountAsync(0);
        await Page.GetByRole(AriaRole.Switch).ClickAsync();
        await Page.ReloadAsync();
        await WaitForWorkspaceAsync();
        await Expect(Page.Locator("html")).ToHaveAttributeAsync("data-theme", "dark");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Speech settings" }).ClickAsync();
        await Expect(Page.Locator("#speech-provider option")).ToHaveCountAsync(1);
        await Expect(Page.Locator("#speech-provider")).ToHaveValueAsync("browser");
        await Expect(Page.Locator("#speech-language option")).ToHaveCountAsync(70);
        await Page.Locator("#speech-language").SelectOptionAsync(new SelectOptionValue { Label = "Spanish" });
        await Page.Locator("[data-speech-cancel]").ClickAsync();
        await WaitForWorkspaceAsync();
        await RegisterAsync();
        await OpenAppSettingsAsync();
        await Expect(Page.Locator("a[href='/admin']")).ToHaveCountAsync(0);
        await Expect(Page.Locator("#speech-provider option[value=elevenlabs]")).ToHaveCountAsync(1);
        var response = await Page.APIRequest.GetAsync("/api/web/admin/credits");
        Assert.Equal(403, response.Status);
        Assert.Contains("application/problem+json", response.Headers["content-type"]);
    }

    [BrowserFact]
    public async Task SpeechControlsWaitForLanguagesAndRecoverWithoutAReload()
    {
        const string path = "/api/web/languages";
        ExpectHttpFailure("GET", path, 503);
        await Page.RouteAsync("**" + path, route => route.FulfillAsync(new()
        {
            Status = 503,
            ContentType = "application/problem+json",
            Body = """{"detail":"The language list is unavailable."}""",
        }), new() { Times = 1 });

        await Page.GotoAsync("/settings");
        var speech = Page.GetByRole(AriaRole.Button, new() { Name = "Speech settings" });
        var error = Page.Locator(".preferences .problem");
        await Expect(error).ToContainTextAsync("The language list is unavailable.");
        await Expect(speech).ToBeDisabledAsync();
        await error.GetByRole(AriaRole.Button).ClickAsync();
        await speech.ClickAsync();
        await Expect(Page.Locator("#speech-language")).ToBeVisibleAsync();
        await Expect(Page.Locator("#speech-language option")).ToHaveCountAsync(70);
        await Expect(error).ToHaveCountAsync(0);
        await Page.Locator("[data-speech-cancel]").ClickAsync();
        await WaitForWorkspaceAsync();
    }

    [BrowserFact]
    public async Task OperatorSearchGrantAndUsageReportsStayInTheTestDatabase()
    {
        var operatorId = Environment.GetEnvironmentVariable("GLOSIFY_BROWSER_ADMIN_USER_ID");
        Assert.True(Guid.TryParse(operatorId, out _), "Use scripts/run-browser-tests.sh to supply an isolated test operator ID.");
        var email = $"operator-{operatorId}@example.test";
        var userEmail = $"student-{Guid.NewGuid():N}@example.test";
        const string password = "Portfolio!123";
        await SeedExistingAccountAsync(email, password, operatorId: operatorId);
        await SeedExistingAccountAsync(userEmail, password);
        await Page.GotoAsync("/admin");
        await Page.GetByLabel("Email Address").FillAsync(email);
        await Page.GetByLabel("Password", new() { Exact = true }).FillAsync(password);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Log In" }).ClickAsync();
        await Expect(Page).ToHaveURLAsync(new Regex("/admin$"));
        await Expect(Page.Locator(".rail.desktop a[href='/admin']")).ToBeVisibleAsync();
        await Page.Locator("main a[href='/admin/credits']").ClickAsync();
        await Expect(Page.Locator("main table").First).ToBeVisibleAsync();
        await Page.GetByLabel("Search users by email").FillAsync(userEmail);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Search", Exact = true }).ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = userEmail })).ToBeVisibleAsync();
        var note = $"Browser grant {Guid.NewGuid():N}";
        await Page.GetByLabel("Grant credits").FillAsync("7");
        await Page.GetByLabel("Reason for grant").FillAsync(note);
        var grant = await Page.RunAndWaitForResponseAsync(
            () => Page.GetByRole(AriaRole.Button, new() { Name = "Grant", Exact = true }).ClickAsync(),
            response => response.Request.Method == "POST" && new Uri(response.Url).AbsolutePath == "/api/web/admin/credits");
        Assert.Equal(204, grant.Status);
        Assert.True(grant.Request.Headers.ContainsKey("requestverificationtoken"));
        await Expect(Page.Locator("main")).ToContainTextAsync(note);
        await Expect(Page.Locator("main")).ToContainTextAsync("7 available");
        await WaitForWorkspaceAsync();
        foreach (var report in new[] { "AvatarUsage", "GameUsage" })
        {
            await Page.GotoAsync("/Admin/" + report);
            var results = Page.GetByRole(AriaRole.Heading, new() { Name = "Recent calls" });
            await Expect(results).ToBeVisibleAsync();
            await Page.GetByLabel("Provider", new() { Exact = true }).FillAsync("browser-test");
            await Page.GetByRole(AriaRole.Button, new() { Name = "Filter" }).ClickAsync();
            await Expect(Page).ToHaveURLAsync(new Regex("provider=browser-test"));
            await Expect(results).ToBeVisibleAsync();
            await Expect(Page.Locator("main")).ToContainTextAsync("0 sessions");
            await WaitForWorkspaceAsync();
        }
        await Page.GotoAsync("/Admin/TranslationCaptures");
        await Expect(Page.Locator("form[action='/api/web/admin/captures']")).ToBeVisibleAsync();
    }

    [BrowserFact]
    public async Task IdentityChallengesUseTheBrowserOriginAndKeepTheReturnUrl()
    {
        const string target = "/quizzes?mode=typing&page=2";
        foreach (var route in new[] { "LoginWith2fa", "LoginWithRecoveryCode" })
        {
            var expired = await Page.APIRequest.GetAsync(
                $"/Identity/Account/{route}?returnUrl={Uri.EscapeDataString(target)}", new() { MaxRedirects = 0 });
            Assert.Equal(302, expired.Status);
            var challenge = new Uri(_settings.BaseUri, expired.Headers["location"]);
            Assert.Equal(new Uri(_settings.BaseUri, "/login").GetLeftPart(UriPartial.Path), challenge.GetLeftPart(UriPartial.Path));
            Assert.Equal(target, QueryHelpers.ParseQuery(challenge.Query)["returnUrl"].ToString());
        }

        var manage = await Page.APIRequest.GetAsync("/Identity/Account/Manage", new() { MaxRedirects = 0 });
        Assert.Equal(302, manage.Status);
        Assert.Equal(new Uri(_settings.BaseUri, "/login").GetLeftPart(UriPartial.Path),
            new Uri(_settings.BaseUri, manage.Headers["location"]).GetLeftPart(UriPartial.Path));

        foreach (var entry in new[] { "/login", "/Account/Register" })
        {
            await Page.GotoAsync(entry + "?returnUrl=" + Uri.EscapeDataString(target));
            foreach (var (provider, path) in new[] { ("Google", "/signin-google"), ("Microsoft", "/signin-microsoft") })
            {
                var form = Page.Locator($"form:has(input[name=provider][value='{provider}'])");
                await Expect(form).ToBeVisibleAsync();
                var action = Assert.IsType<string>(await form.GetAttributeAsync("action"));
                Assert.Equal("/Account/ExternalLogin", action);
                var data = Page.APIRequest.CreateFormData();
                foreach (var field in new[] { "provider", "returnUrl", "__RequestVerificationToken" })
                {
                    var value = await form.Locator($"input[name={field}]").InputValueAsync();
                    if (field == "returnUrl") Assert.Equal(target, value);
                    data.Set(field, value);
                }
                var challenge = await Page.APIRequest.PostAsync(action, new() { Form = data, MaxRedirects = 0 });
                Assert.Equal(302, challenge.Status);
                var destination = new Uri(challenge.Headers["location"]);
                Assert.Equal(Uri.UriSchemeHttps, destination.Scheme);
                var parameters = QueryHelpers.ParseQuery(destination.Query);
                Assert.Equal(new Uri(_settings.BaseUri, path).AbsoluteUri, parameters["redirect_uri"].ToString());
                Assert.False(string.IsNullOrEmpty(parameters["state"]));
            }
        }
        await Page.GotoAsync("/Account/ForgotPassword");
        await Expect(Page.Locator(".back-to-login")).ToHaveAttributeAsync("href", "/login");
    }
}
