using Glosify.Contracts;
using Glosify.Controllers.Web;
using Glosify.Infrastructure.Api;
using Glosify.Localization;
using Glosify.Models.Api;
using Glosify.Models.Library;
using Glosify.Services.Ai;
using Glosify.Services.Books;
using Glosify.Services.Quizzes;
using Microsoft.AspNetCore.Mvc;

namespace Glosify.Controllers;

[Route("api/web/books")]
public sealed class BooksController(IBookDocumentService books, IQuizService quizzes,
    ILogger<BooksController> logger, IPaidServiceGate paidServices) : WebController
{
    private static ReaderBook Project(BookDocument book) => new(book.Id, book.Title, book.PageCount,
        book.PreferredTranslationLanguage, book.ProcessingStatus, book.ProcessingMessage, book.CreatedAt);

    [HttpGet]
    public async Task<ActionResult<ReaderBook[]>> Index(CancellationToken ct) =>
        (await books.GetUserBooksAsync(UserId, ct)).Select(Project).ToArray();

    [HttpPost]
    [RequestSizeLimit(26 * 1024 * 1024)]
    public async Task<ActionResult<ReaderBook>> Upload(IFormFile? file, CancellationToken ct)
    {
        var status = await paidServices.GetStatusAsync(ct);
        var text = new UiTextStringLocalizer();
        if (!status.Available)
        {
            var reason = System.Globalization.CultureInfo.CurrentUICulture.Name != DisplayCultureCatalog.DefaultCulture
                ? text["Books.PaidReason"].Value : status.Reason ?? PaidServiceGate.BudgetExhaustedReason;
            var reset = status.ResetsAtUtc.ToString("yyyy-MM-dd HH:mm 'UTC'", System.Globalization.CultureInfo.InvariantCulture);
            return GlosifyProblemDetails.Result(HttpContext, 503, ApiErrorCodes.PaidServicesBudgetExhausted,
                text["Books.PaidUnavailable", reason, reset].Value);
        }
        if (file is null) return BadRequest(text["Books.UploadRequired"].Value);
        try
        {
            return Project(await books.UploadAsync(UserId, file, ct));
        }
        catch (ArgumentException ex)
        {
            logger.LogInformation(ex, "Invalid PDF upload for user {UserId}", UserId);
            return BadRequest(text["Books.UploadInvalid"].Value);
        }
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct) =>
        await books.DeleteAsync(id, UserId, ct) ? NoContent() : NotFound();

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ReaderDocument>> Read(Guid id, CancellationToken ct)
    {
        var book = await books.GetOwnedDocumentAsync(id, UserId, ct);
        if (book is null) return NotFound();
        var library = await quizzes.GetUserQuizzesAsync(UserId, ct);
        return new ReaderDocument(Project(book), library.Select(QuizSummaryDto.From).ToArray());
    }

    [HttpGet("{id:guid}/file")]
    public async Task<IActionResult> File(Guid id, CancellationToken ct)
    {
        try
        {
            var stream = await books.OpenOwnedPdfAsync(id, UserId, ct);
            return File(stream, "application/pdf", enableRangeProcessing: true);
        }
        catch (FileNotFoundException)
        {
            return NotFound();
        }
    }

    [HttpGet("{id:guid}/pages/{pageNumber:int}")]
    public async Task<ActionResult<BookPageDto>> Page(Guid id, int pageNumber, CancellationToken ct)
    {
        var page = await books.GetOwnedPageAsync(id, pageNumber, UserId, ct);
        return page is null ? NotFound() : new BookPageDto(page.PageNumber, page.Text, page.ExtractionWarning);
    }
}
