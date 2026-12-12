using Glosify.Contracts;
using Glosify.Controllers.Web;
using Glosify.Models;
using Glosify.Services.Flashcards;
using Glosify.Services.Quizzes;
using Glosify.Services.Words;
using Microsoft.AspNetCore.Mvc;

namespace Glosify.Controllers;

[Route("api/web/practice/flashcards")]
public sealed class FlashcardQuizController(IQuizService quizzes, IWordService words,
    IFlashcardSessionService sessions, IQuizAttemptService attempts) : WebController
{
    [HttpPost]
    public async Task<ActionResult<PracticeStep>> Start(PracticeStart request, CancellationToken ct = default)
    {
        var quiz = await quizzes.FindQuizAsync(UserId, request.QuizId, ct);
        if (quiz is null) return NotFound();
        var input = request.Normalize(quiz.TargetLanguage);
        var ids = WordIdList.Parse(input.SelectedWordIds);
        if (ids.Count == 0)
        {
            if (input.Restart)
                sessions.ResetSession(UserId, quiz.Id, input.Direction, input.ItemType, input.WordCount, input.RangeStart, input.RangeEnd);
            else if (sessions.FindResumableSession(UserId, quiz.Id, input.Direction, input.ItemType, input.WordCount,
                         input.RangeStart, input.RangeEnd) is { } resumed && await CurrentCardExistsAsync(resumed, resumed.CurrentIndex, ct))
                return PracticeStep.From(resumed);
        }

        var cards = ids.Count > 0
            ? await words.LoadCardsByIdsAsync(quiz.Id, ids, ct)
            : PracticeItemType.IsSentences(input.ItemType)
                ? await words.LoadSentenceCardsAsync(quiz.Id, input.WordCount, input.RangeStart, input.RangeEnd, ct)
                : await words.LoadCardsAsync(quiz.Id, input.WordCount, input.RangeStart, input.RangeEnd, ct);
        if (cards.Count == 0) return BadRequest("No items match that selection.");
        var data = cards.Select(c => new FlashcardCardData
        {
            Id = c.Id, Lemma = c.Lemma, Translation = c.Translation,
            ExampleSentence = c.ExampleSentence, ExampleTranslation = c.ExampleTranslation
        }).ToArray();
        var session = sessions.StartSession(UserId, quiz.Id, quiz.Name, quiz.SourceLanguage, quiz.TargetLanguage,
            ids.Count > 0 ? data.Length : input.WordCount, data, input.Direction, input.ItemType,
            input.RangeStart, input.RangeEnd, input.SelectedWordIds);
        sessions.SaveSession(session);
        return PracticeStep.From(session);
    }

    [HttpGet("{sessionId}")]
    public async Task<ActionResult<PracticeStep>> Session(string sessionId, CancellationToken ct = default)
    {
        var session = sessions.FindSession(sessionId, UserId);
        if (session is null) return NotFound();
        var index = session.CurrentIndex;
        if (index < session.Cards.Count && !await CurrentCardExistsAsync(session, index, ct))
            return StaleCard();
        lock (session)
        {
            if (session.CurrentIndex != index) return StaleCard();
            return PracticeStep.From(session);
        }
    }

    [HttpPost("{sessionId}/{expectedIndex:int}/reveal")]
    [ProducesResponseType<PracticeStep>(200)]
    public Task<IActionResult> Reveal(string sessionId, int expectedIndex, CancellationToken ct = default) =>
        Advance(sessionId, expectedIndex, null, ct);

    [HttpPost("{sessionId}/{expectedIndex:int}/rate")]
    [ProducesResponseType<PracticeStep>(200)]
    public Task<IActionResult> Rate(string sessionId, string rating, int expectedIndex, CancellationToken ct = default) =>
        rating is "again" or "good" or "easy" or "skip"
            ? Advance(sessionId, expectedIndex, rating, ct)
            : Task.FromResult<IActionResult>(Problem(statusCode: 400, detail: "Choose Again or Got it."));

    private async Task<IActionResult> Advance(string sessionId, int expectedIndex, string? rating, CancellationToken ct)
    {
        var session = sessions.FindSession(sessionId, UserId);
        if (session is null) return NotFound();
        var index = session.CurrentIndex;
        if (index != expectedIndex || index >= session.Cards.Count || !await CurrentCardExistsAsync(session, index, ct))
            return StaleCard();
        bool completed;
        PracticeStep step;
        lock (session)
        {
            if (session.CurrentIndex != index || (rating is not (null or "skip") && !session.IsAnswerRevealed))
                return StaleCard();
            if (rating is null) sessions.RevealAnswer(session);
            else sessions.ApplyRating(session, rating);
            completed = session.CurrentIndex >= session.Cards.Count && !session.AttemptRecorded;
            if (completed) session.AttemptRecorded = true;
            sessions.SaveSession(session);
            step = PracticeStep.From(session);
        }
        if (completed) await attempts.RecordFlashcardAttemptAsync(session, ct);
        return Ok(step);
    }

    private ObjectResult StaleCard() => Problem(statusCode: 409, detail: "This card changed. Reopen the quiz to continue.");

    private async Task<bool> CurrentCardExistsAsync(FlashcardSessionData session, int index, CancellationToken ct)
    {
        var card = session.Cards.ElementAtOrDefault(index);
        var exists = card is not null && await words.CardMatchesAsync(session.QuizId, UserId, card.Id, card.Lemma,
            card.Translation, PracticeItemType.IsSentences(session.PracticeItemType), ct);
        if (!exists) sessions.RemoveSession(session.SessionId, UserId);
        return exists;
    }

    [HttpPost("{sessionId}/retry")]
    public ActionResult<PracticeStep> RestartAgain(string sessionId)
    {
        var session = sessions.FindSession(sessionId, UserId);
        if (session is null) return NotFound();
        FlashcardCardData[] missed;
        lock (session) missed = session.AgainCards.ToArray();
        if (missed.Length == 0) return BadRequest("There are no missed items.");
        var retry = sessions.StartSession(UserId, session.QuizId, session.QuizName, session.SourceLanguage, session.TargetLanguage,
            missed.Length, missed, session.PracticeDirection, session.PracticeItemType) with { CanResumeFromSettings = false };
        sessions.SaveSession(retry);
        return PracticeStep.From(retry);
    }
}
