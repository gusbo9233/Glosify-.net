using System.Globalization;
using Glosify.Contracts;
using Glosify.Localization;
using Glosify.Models;
using Glosify.Services.Ai;
using Glosify.Services.Auth;
using Glosify.Services.Avatar;
using Glosify.Services.Language;
using Glosify.Services.Legal;
using Glosify.Services.Payments;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace Glosify.Controllers.Web;

[Route("api/web")]
public sealed class SessionController(ILanguageContext languages, IQuizLanguagePreferenceService preferences) : WebController
{
    [HttpGet("session"), AllowAnonymous]
    public ActionResult<BrowserSession> Session(AdministratorAccess admins, IOptions<AvatarOptions> avatar,
        IStripePaymentService payments, IOptions<LegalOptions> legal, IOptions<AiUsageOptions> usage, IConfiguration configuration)
    {
        var signedIn = User.Identity?.IsAuthenticated == true;
        var selected = QuizLanguageCatalog.Find(languages.CurrentLanguage);
        return new BrowserSession(
            signedIn ? UserId : null, signedIn ? User.Identity?.Name : null, admins.IsAdmin(User),
            signedIn && avatar.Value.Enabled, signedIn && payments.IsEnabled,
            admins.IsAdmin(User) && configuration.GetValue<bool>("SharedAuth:Enabled"),
            CultureInfo.CurrentUICulture.Name, selected is null ? null : LanguageOption.From(selected),
            HomeLanguageQuoteCatalog.Find(selected?.Code),
            DisplayCultureCatalog.All.Select(c => new CultureOption(c.Name, c.NativeName, c.IsRightToLeft)).ToArray(),
            new(legal.Value.ControllerName, legal.Value.ContactEmail, usage.Value.TrialGrantCredits));
    }

    [HttpGet("session/antiforgery"), AllowAnonymous]
    public ActionResult<RequestToken> Antiforgery([FromServices] IAntiforgery antiforgery) =>
        new RequestToken(antiforgery.GetAndStoreTokens(HttpContext).RequestToken!);

    [HttpGet("account/balance")]
    public async Task<ActionResult<CreditBalance>> Balance(IAiCreditService credits, CancellationToken ct)
    {
        var account = await credits.GetOrCreateAccountAsync(UserId, ct);
        return new CreditBalance(CreditAmounts.Display(account.AvailableCredits));
    }

    [HttpGet("text/{culture}"), AllowAnonymous]
    public ActionResult<IReadOnlyDictionary<string, string>> Text(string culture) =>
        DisplayCultureCatalog.TryCanonicalize(culture, out var canonical)
            ? Ok(UiTextStringLocalizer.Catalog(canonical)) : NotFound();

    [HttpGet("languages"), AllowAnonymous]
    public ActionResult<LanguageOption[]> Languages() => QuizLanguageCatalog.All.Select(LanguageOption.From).ToArray();

    [HttpPut("languages"), AllowAnonymous]
    public async Task<ActionResult<LanguageOption>> Select(LanguageSelection input, CancellationToken ct) =>
        await SetLanguageAsync(input.Language, ct) is { } language
            ? language : BadRequest("Choose a supported language.");

    // A server-rendered picker can also submit a regular form before hydration
    // or when scripting is disabled. Apply the same preference and CSRF rules.
    [HttpPost("/learning-language"), AllowAnonymous]
    public async Task<IActionResult> SelectFromForm([FromForm] string language, [FromForm] string? returnUrl, CancellationToken ct)
    {
        if (await SetLanguageAsync(language, ct) is null) return BadRequest("Choose a supported language.");
        return LocalRedirect(Url.IsLocalUrl(returnUrl) ? returnUrl! : "/");
    }

    private async Task<LanguageOption?> SetLanguageAsync(string name, CancellationToken ct)
    {
        var language = QuizLanguageCatalog.Find(name);
        if (language is null) return null;
        if (User.Identity?.IsAuthenticated == true)
            language = await preferences.SetSelectedAsync(UserId, language.Name, ct);
        return languages.TrySetLanguage(language.Name) ? LanguageOption.From(language) : null;
    }

    [HttpDelete("languages"), AllowAnonymous]
    public async Task<IActionResult> Clear(CancellationToken ct)
    {
        if (User.Identity?.IsAuthenticated == true) await preferences.ClearAsync(UserId, ct);
        languages.Clear();
        return NoContent();
    }
}
