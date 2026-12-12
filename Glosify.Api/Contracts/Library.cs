using System.ComponentModel.DataAnnotations;
using Glosify.Models.Api;
using Glosify.Services.Guest;
using Glosify.Services.RealtimeTranslation;

namespace Glosify.Contracts;

public sealed record StarterSample(
    Guid Id, string Title, string QuizName, string Language, string SourceLanguage, string ContentCode,
    string SourceCode, string PdfUrl, IReadOnlyList<GuestCard> Cards, string ConversationTitle,
    IReadOnlyList<string> Transcript, IReadOnlyList<string> Translation, string OriginalText, string TranslatedText);

public sealed record ReaderBook(Guid Id, string Title, int PageCount, string? PreferredTranslationLanguage,
    string ProcessingStatus, string? ProcessingMessage, DateTimeOffset CreatedAt);
public sealed record ReaderDocument(ReaderBook Book, IReadOnlyList<QuizSummaryDto> Quizzes);
public sealed record TranscriptTitle([param: Required, StringLength(160)] string Title);
public sealed record TranscriptDocument(
    Guid Id, string Title, string TargetLanguage, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt,
    IReadOnlyList<TranscriptTextSegment> Segments, int Page, int PageSize, int TotalSegments, bool HasActiveSession,
    string SelectedStream, int SourceSegmentCount, int TranslationSegmentCount, string SourceKind,
    IReadOnlyList<TranscriptPageSpan> PageSpans);
