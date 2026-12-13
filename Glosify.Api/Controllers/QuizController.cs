using Glosify.Contracts;
using Glosify.Controllers.Web;
using Glosify.Filters;
using Glosify.Localization;
using Glosify.Models.Api;
using Glosify.Models.Requests;
using Glosify.Services;
using Glosify.Services.Ai;
using Glosify.Services.Language;
using Glosify.Services.Quizzes;
using Glosify.Services.Words;
using Microsoft.AspNetCore.Mvc;

namespace Glosify.Controllers;

[Route("api/web/quizzes")]
public sealed class QuizController(
    IQuizService quizzes,
    ICollectionService collections,
    IWordService words,
    IImageTextExtractionService images,
    ILanguageContext languages) : WebController
{
    [HttpGet]
    public async Task<ActionResult<QuizLibrary>> Index(Guid? collectionId, CancellationToken ct)
    {
        if (languages.CurrentLanguage is not { } language) return MissingLanguage();
        var folders = await collections.GetCollectionsAsync(UserId, language, ct);
        var parent = folders.FirstOrDefault(c => c.Id == collectionId);
        if (collectionId.HasValue && parent is null) return NotFound();

        var library = await quizzes.GetUserQuizzesAsync(UserId, ct);
        var counts = await quizzes.GetWordCountsAsync(library.Select(q => q.Id).ToArray(), ct);
        var prompt = QuizJsonGenerationPrompt.Build(QuizLanguageCatalog.IsFreestyle(language),
            QuizLanguageDisplay.Name(language), parent?.Name ?? new UiTextStringLocalizer()["Quiz.JsonImportTopLevel"].Value);
        return new QuizLibrary(library.Select(QuizSummaryDto.From).ToArray(),
            folders.Select(CollectionDto.From).ToArray(), counts, prompt);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<QuizContents>> Details(Guid id, CancellationToken ct)
    {
        if (languages.CurrentLanguage is null) return MissingLanguage();
        var quiz = await quizzes.FindQuizAsync(UserId, id, ct);
        if (quiz is null) return NotFound();
        var items = await words.GetWordsAsync(id, ct);
        var sentences = await words.GetSentencesAsync(id, ct);
        return new QuizContents(QuizSummaryDto.From(quiz),
            items.Select(w => new WordDto(w.Id, w.Lemma, w.Translation, w.CreatedAt)).ToArray(),
            sentences.Select(s => new SentenceDto(s.Id, s.Text, s.Translation, s.WordCount)).ToArray());
    }

    [HttpPost]
    public async Task<ActionResult<QuizSummaryDto>> Create(CreateQuizInput input, CancellationToken ct)
    {
        if (languages.CurrentLanguage is not { } language) return MissingLanguage();
        if (!string.Equals(input.TargetLanguage, language, StringComparison.OrdinalIgnoreCase))
            return Conflict("The selected language changed. Reload the library.");
        var quiz = await quizzes.CreateQuizAsync(input.Name.Trim(), input.SourceLanguage.Trim(), language, UserId, input.CollectionId, ct);
        return CreatedAtAction(nameof(Details), new { id = quiz.Id }, QuizSummaryDto.From(quiz));
    }

    [HttpPost("collections")]
    public async Task<ActionResult<CollectionDto>> CreateCollection(CreateCollectionInput input, CancellationToken ct)
    {
        if (languages.CurrentLanguage is not { } language) return MissingLanguage();
        return CollectionDto.From(await collections.CreateCollectionAsync(input.Name.Trim(), language, UserId, input.ParentCollectionId, ct));
    }

    [HttpPut("collections/{id:guid}")]
    public async Task<IActionResult> RenameCollection(Guid id, RenameCollectionRequest input, CancellationToken ct) =>
        await collections.RenameCollectionAsync(id, input.Name.Trim(), UserId, ct) ? NoContent() : NotFound();

    [HttpDelete("collections/{id:guid}")]
    public async Task<IActionResult> DeleteCollection(Guid id, CancellationToken ct) =>
        await collections.DeleteCollectionAsync(id, UserId, ct) ? NoContent() : NotFound();

    [HttpPut("{id:guid}/collection")]
    public async Task<IActionResult> Move(Guid id, MoveQuizRequest input, CancellationToken ct) =>
        await collections.MoveQuizToCollectionAsync(id, input.CollectionId, UserId, ct) ? NoContent() : NotFound();

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteQuiz(Guid id, CancellationToken ct) =>
        await quizzes.DeleteQuizAsync(id, UserId, ct) is null ? NotFound() : NoContent();

    [HttpPost("words")]
    public async Task<IActionResult> AddWord(AddWordInput input, CancellationToken ct)
    {
        if (languages.CurrentLanguage is null) return MissingLanguage();
        if (await quizzes.FindQuizAsync(UserId, input.QuizId, ct) is null) return NotFound();
        return await words.AddWordAsync(input.QuizId, input.Word.Trim(), input.Translation.Trim(), ct)
            ? NoContent() : Conflict("This word could not be added. Check for duplicates.");
    }

    [HttpDelete("words")]
    public async Task<IActionResult> DeleteWord([FromQuery] string id, CancellationToken ct) =>
        await words.DeleteWordAsync(id, UserId, ct) is null ? NotFound() : NoContent();

    [HttpDelete("sentences/{id:guid}")]
    public async Task<IActionResult> DeleteSentence(Guid id, CancellationToken ct) =>
        await words.DeleteSentenceAsync(id, UserId, ct) is null ? NotFound() : NoContent();

    private const int ImageLimit = 8 * 1024 * 1024;

    [HttpPost("{id:guid}/image")]
    // The limit on the complete request includes multipart headers and delimiters.
    [RequestSizeLimit(ImageLimit + 64 * 1024)]
    [AiServiceExceptionFilter]
    public async Task<ActionResult<ExtractedTextDto>> ExtractTextFromImage(Guid id, IFormFile image, CancellationToken ct)
    {
        if (languages.CurrentLanguage is null) return MissingLanguage();
        var quiz = await quizzes.FindQuizAsync(UserId, id, ct);
        if (quiz is null) return NotFound();
        if (image.Length is 0 or > ImageLimit ||
            image.ContentType.Trim().ToLowerInvariant() is not ("image/jpeg" or "image/jpg" or "image/png"))
            return BadRequest("Choose a PNG or JPEG image up to 8 MB.");
        await using var stream = image.OpenReadStream();
        var text = await images.ExtractTextAsync(UserId, stream, image.ContentType, quiz.SourceLanguage, quiz.TargetLanguage, ct);
        return string.IsNullOrWhiteSpace(text) ? UnprocessableEntity("No readable text was found in that image.") : new ExtractedTextDto(text);
    }
}
