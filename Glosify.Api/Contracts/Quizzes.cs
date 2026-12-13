using Glosify.Models.Api;

namespace Glosify.Contracts;

public sealed record QuizLibrary(
    IReadOnlyList<QuizSummaryDto> Quizzes,
    IReadOnlyList<CollectionDto> Collections,
    IReadOnlyDictionary<Guid, int> WordCounts,
    string ImportPrompt);

public sealed record QuizContents(
    QuizSummaryDto Quiz,
    IReadOnlyList<WordDto> Words,
    IReadOnlyList<SentenceDto> Sentences);
