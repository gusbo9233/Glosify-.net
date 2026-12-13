using Glosify.Controllers.Web;
using Glosify.Services.Language;
using Glosify.Services.Translator;
using Microsoft.AspNetCore.Mvc;

namespace Glosify.Controllers;

[Route("api/web/translations")]
public sealed class TranslationsController(ITextTranslationService translations, ILanguageContext languages) : WebController
{
    private QuizLanguage? Current => QuizLanguageCatalog.Find(languages.CurrentLanguage);

    [HttpGet]
    public async Task<ActionResult<SavedTranslationLibraryPage>> Index(int page = 1, CancellationToken ct = default)
    {
        if (Current is not { IsLanguageLearning: true } language) return MissingLanguage();
        return await translations.GetLibraryAsync(UserId, language.Code, page, 24, ct);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<SavedTranslationSessionDetailPage>> Details(Guid id, int page = 1, CancellationToken ct = default)
    {
        if (Current is not { IsLanguageLearning: true } language) return MissingLanguage();
        var session = await translations.GetSessionAsync(id, UserId, language.Code, page, 24, ct);
        return session is null ? NotFound() : session;
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        if (Current is not { IsLanguageLearning: true } language) return MissingLanguage();
        await translations.DeleteSessionAsync(id, UserId, language.Code, ct);
        return NoContent();
    }
}
