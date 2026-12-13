using Glosify.Services.Anki;

namespace Glosify.Contracts;

public sealed record AnkiQuiz(Guid Id, string Name, string SourceLanguage, bool Linked, bool IncludeSentences);
public sealed record AnkiLibrary(
    string TargetLanguage, Guid? CollectionId, string Direction, bool HasCards,
    Guid? SelectedQuizId, IReadOnlyList<AnkiQuiz> Quizzes, IReadOnlyList<AnkiAvailableItem> Items,
    IReadOnlyList<string> SourceLanguages, int MaximumChanges);
public sealed record AnkiReview(AnkiStudyState State, AnkiStatistics? Statistics, Guid ClientToken, bool AnswerRevealed);
