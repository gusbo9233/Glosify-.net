using Glosify.Contracts;
using Glosify.Controllers.Web;
using Glosify.Models;
using Glosify.Services.Anki;
using Glosify.Services.Language;
using Microsoft.AspNetCore.Mvc;

namespace Glosify.Controllers;

[Route("api/web/anki")]
public sealed class AnkiController(IAnkiCollectionService collections, IAnkiStudyService study,
    IAnkiStatisticsService statistics, ILanguageContext languages) : WebController
{
    [HttpGet]
    public async Task<ActionResult<AnkiLibrary>> Index(Guid? quizId = null, string? search = null, CancellationToken cancellationToken = default)
    {
        if (languages.CurrentLanguage is not { } language) return MissingLanguage();
        var library = await collections.GetWorkspaceAsync(UserId, language, cancellationToken, quizId, search);
        var links = library.QuizLinks.ToDictionary(link => link.QuizId,
            link => link.SentencesSourceToTarget || link.SentencesTargetToSource);
        return new AnkiLibrary(language, library.Collection?.Id,
            library.Collection?.DefaultDirection ?? PracticeDirection.SourceToTarget,
            library.HasCards, library.SelectedQuizId,
            library.CompatibleQuizzes.Select(q => new AnkiQuiz(q.Id, q.Name, q.SourceLanguage,
                links.TryGetValue(q.Id, out var includeSentences), includeSentences)).ToArray(),
            library.AvailableItems, library.SourceLanguages, AnkiCollectionService.MaximumMembershipChanges);
    }

    [HttpPut("direction")]
    public async Task<IActionResult> Direction([FromQuery] string direction, CancellationToken ct)
    {
        if (languages.CurrentLanguage is not { } language) return MissingLanguage();
        var current = await collections.FindForLanguageAsync(UserId, language, ct);
        if (current is null) return BadRequest("Add cards before choosing a practice direction.");
        return await collections.SetPracticeDirectionAsync(current.Id, direction, UserId, ct) ? NoContent() : NotFound();
    }

    [HttpPost("quizzes")]
    public async Task<IActionResult> AddQuiz(AddAnkiQuizForm form, CancellationToken ct)
    {
        if (languages.CurrentLanguage is not { } language) return MissingLanguage();
        return await collections.AddQuizForLanguageAsync(language, form.TimeZoneId, form.QuizId,
            form.IncludeSentences, UserId, ct) ? NoContent() : NotFound();
    }

    [HttpDelete("quizzes/{quizId:guid}")]
    public async Task<IActionResult> RemoveQuiz(Guid quizId, CancellationToken ct)
    {
        if (languages.CurrentLanguage is not { } language) return MissingLanguage();
        var current = await collections.FindForLanguageAsync(UserId, language, ct);
        return current is not null && await collections.RemoveQuizAsync(current.Id, quizId, UserId, ct)
            ? NoContent() : NotFound();
    }

    [HttpPut("items")]
    [RequestSizeLimit(1024 * 1024)]
    public async Task<IActionResult> Items(SaveAnkiItemsForm form, CancellationToken ct)
    {
        if (languages.CurrentLanguage is not { } language) return MissingLanguage();
        if (form.Add.Count + form.Remove.Count > AnkiCollectionService.MaximumMembershipChanges) return BadRequest();
        var add = ParseKeys(form.Add);
        var remove = ParseKeys(form.Remove);
        if (add is null || remove is null) return BadRequest();
        if (add.Count + remove.Count == 0) return NoContent();
        return await collections.SetMembershipForLanguageAsync(language, form.TimeZoneId, add, remove, UserId, ct)
            ? NoContent() : NotFound();
    }

    [HttpPost("items")]
    public async Task<IActionResult> AddItem(AddAnkiItemForm form, CancellationToken ct)
    {
        if (languages.CurrentLanguage is not { } language) return MissingLanguage();
        return await collections.AddItemForLanguageAsync(language, form.TimeZoneId,
            new(form.QuizId, form.ItemType, form.ItemId), UserId, ct) ? NoContent() : NotFound();
    }

    [HttpGet("study")]
    public async Task<ActionResult<AnkiReview>> Study(Guid? cardId = null, CancellationToken cancellationToken = default)
    {
        if (languages.CurrentLanguage is not { } language) return MissingLanguage();
        var collection = await collections.FindForLanguageAsync(UserId, language, cancellationToken);
        if (collection is null) return NotFound();
        var state = await study.GetNextAsync(collection.Id, UserId, collection.DefaultDirection, cardId, cancellationToken);
        if (state is null) return NotFound();
        if (cardId.HasValue && state.Card?.CardId != cardId)
            return Conflict("This card changed. Reload Anki to continue.");
        if (!cardId.HasValue && state.Card is { } hidden)
            state = state with { Card = hidden with { Answer = "", Intervals = new Dictionary<string, string>() } };
        return new AnkiReview(state, await statistics.ReadSnapshotAsync(collection.Id, UserId, state.Direction, cancellationToken),
            Guid.NewGuid(), cardId.HasValue);
    }

    [HttpPost("rate")]
    public async Task<IActionResult> Rate(RateAnkiCardForm form, CancellationToken ct)
    {
        if (!ModelState.IsValid || form.ClientToken.GetValueOrDefault() == Guid.Empty)
            return BadRequest("Reload the card and choose a rating.");
        if (languages.CurrentLanguage is not { } language ||
            !await collections.IsOwnedByLanguageAsync(form.CollectionId, language, UserId, ct)) return NotFound();
        var outcome = await study.RateAsync(new(form.CollectionId, form.CardId, form.Rating,
            form.ClientToken.GetValueOrDefault(), form.RowVersion, form.DurationMilliseconds), UserId, ct);
        return outcome is AnkiRatingOutcome.Saved or AnkiRatingOutcome.Replayed
            ? NoContent() : Conflict("This card is no longer available. Reload Anki to continue.");
    }

    private static List<AnkiItemKey>? ParseKeys(IEnumerable<string> keys)
    {
        var parsed = new List<AnkiItemKey>();
        foreach (var key in keys.Distinct(StringComparer.Ordinal))
        {
            if (string.IsNullOrWhiteSpace(key)) return null;
            // Word ids are opaque and can contain additional separators.
            var parts = key.Split(':', 3);
            if (parts.Length != 3 || parts[0] is not (PracticeItemType.Words or PracticeItemType.Sentences)
                || !Guid.TryParse(parts[1], out var quizId) || string.IsNullOrWhiteSpace(parts[2])) return null;
            parsed.Add(new AnkiItemKey(quizId, parts[0], parts[2]));
        }
        return parsed;
    }
}
