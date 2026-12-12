using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using Glosify.Models;
using Glosify.Services.Flashcards;
using Glosify.Services.Language;
using Glosify.Services.Typing;

namespace Glosify.Contracts;

public sealed record PracticeStart(
    Guid QuizId,
    [param: Range(1, QuizSessionLimits.MaxItems)] int WordCount = 20,
    [param: Required, RegularExpression("^(source-to-target|target-to-source)$")] string Direction = PracticeDirection.SourceToTarget,
    [param: Required, RegularExpression("^(words|sentences)$")] string ItemType = PracticeItemType.Words,
    [param: Range(0, 100)] int RangeStart = 0,
    [param: Range(0, 100)] int RangeEnd = 100,
    string? SelectedWordIds = null,
    bool Restart = false) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (QuizId == Guid.Empty || RangeStart >= RangeEnd || WordIdList.Parse(SelectedWordIds).Count > QuizSessionLimits.MaxItems)
            yield return new ValidationResult("Choose a quiz and a valid range or selection.");
    }

    public PracticeStart Normalize(string language)
    {
        var type = QuizLanguageCatalog.IsFreestyle(language) ? PracticeItemType.Words : PracticeItemType.Normalize(ItemType);
        return this with { Direction = PracticeDirection.Normalize(Direction), ItemType = type,
            SelectedWordIds = PracticeItemType.IsSentences(type) ? null : SelectedWordIds };
    }
}

public sealed record PracticeStep(
    string SessionId, string QuizName, PracticeStart Settings, string PromptLanguage, string AnswerLanguage,
    int Index, int Total, int Correct, int Incorrect, int Skipped, string? Prompt,
    string? Answer = null, string? Example = null, string? ExampleTranslation = null)
{
    public static PracticeStep From(FlashcardSessionData session)
    {
        lock (session)
        {
            var card = session.CurrentIndex < session.Cards.Count ? session.Cards[session.CurrentIndex] : null;
            var shown = session.IsAnswerRevealed ? card : null;
            return new(session.SessionId, session.QuizName,
                new(session.QuizId, session.WordCount, session.PracticeDirection, session.PracticeItemType,
                    session.WordRangeStart, session.WordRangeEnd, session.SelectedWordIds),
                session.PromptLanguage, session.AnswerLanguage, session.CurrentIndex, session.Cards.Count,
                session.RememberedCount, session.AgainCount, session.SkippedCount, card?.Prompt,
                shown?.Answer, shown?.ExampleSentence, shown?.ExampleTranslation);
        }
    }

    public static PracticeStep From(TypingSessionData session)
    {
        lock (session)
        {
            return new(session.SessionId, session.QuizName,
                new(session.QuizId, session.WordCount, session.PracticeDirection, session.PracticeItemType,
                    session.WordRangeStart, session.WordRangeEnd, session.SelectedWordIds),
                session.PromptLanguage, session.AnswerLanguage, session.CurrentIndex, session.Words.Count,
                session.CorrectCount, session.IncorrectCount, 0, session.Words.ElementAtOrDefault(session.CurrentIndex)?.Prompt);
        }
    }
}

public sealed record TypingSubmission(
    string SessionId, [property: JsonRequired] int ExpectedIndex, [param: StringLength(8192)] string UserAnswer);
public sealed record TypingFeedback(PracticeStep Step, bool IsCorrect, string CorrectAnswer, string Example, string ExampleTranslation);
