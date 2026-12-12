using Glosify.Contracts;
using Glosify.Controllers.Web;
using Glosify.Services.Language;
using Glosify.Services.RealtimeTranslation;
using Microsoft.AspNetCore.Mvc;

namespace Glosify.Controllers;

[Route("api/web/transcripts")]
public sealed class TranscriptsController(IRealtimeTranslationTranscriptService transcripts, ILanguageContext languages) : WebController
{
    private const int DetailSize = RealtimeTranslationTranscriptService.DetailPageSize;
    private QuizLanguage? Current => QuizLanguageCatalog.Find(languages.CurrentLanguage);

    [HttpGet]
    public async Task<ActionResult<TranscriptLibraryPage>> Index(int page = 1, CancellationToken ct = default)
    {
        if (Current is not { IsLanguageLearning: true } language) return MissingLanguage();
        return await transcripts.GetLibraryAsync(UserId, language.Code, page, 24, ct);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<TranscriptDocument>> Details(Guid id, int page = 1, string? stream = null, CancellationToken ct = default)
    {
        if (Current is not { IsLanguageLearning: true } language) return MissingLanguage();
        var doc = await transcripts.GetDetailAsync(id, UserId, language.Code, page, DetailSize, stream, ct);
        if (doc is null) return NotFound();
        var spans = await transcripts.GetPageSpansAsync(id, UserId, language.Code, doc.SelectedStream, DetailSize, ct);
        return new TranscriptDocument(doc.Id, doc.Title, doc.TargetLanguage, doc.CreatedAt, doc.UpdatedAt,
            doc.Segments.Select(s => new TranscriptTextSegment(s.Sequence, s.Text, s.CapturedAt, s.Speaker)).ToArray(),
            doc.Page, doc.PageSize, doc.TotalSegments, doc.HasActiveSession, doc.SelectedStream,
            doc.SourceSegmentCount, doc.TranslationSegmentCount, doc.SourceKind, spans);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Rename(Guid id, TranscriptTitle input, CancellationToken ct)
    {
        if (Current is not { IsLanguageLearning: true } language) return MissingLanguage();
        await transcripts.RenameAsync(id, UserId, language.Code, input.Title, ct);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        if (Current is not { IsLanguageLearning: true } language) return MissingLanguage();
        await transcripts.DeleteAsync(id, UserId, language.Code, ct);
        return NoContent();
    }
}
