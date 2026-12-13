using Glosify.Contracts;
using Glosify.Controllers.Web;
using Glosify.Models;
using Glosify.Services.Quizzes;
using Glosify.Services.Typing;
using Microsoft.AspNetCore.Mvc;

namespace Glosify.Controllers;

[Route("api/web/practice/typing")]
public sealed class TypingQuizController(IQuizService quizzes, ITypingQuizService typing,
    ITypingSessionService sessions, IQuizAttemptService attempts) : WebController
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
                         input.RangeStart, input.RangeEnd) is { } resumed)
                return PracticeStep.From(resumed);
        }

        var data = await typing.GetQuizDataAsync(quiz.Id, input.WordCount, input.Direction, input.ItemType, input.RangeStart, input.RangeEnd, ids);
        if (data.Words.Count == 0) return BadRequest("No items match that selection.");
        var session = sessions.StartSession(UserId, data.QuizId, data.QuizName, data.SourceLanguage, data.TargetLanguage,
            ids.Count > 0 ? data.Words.Count : input.WordCount, data.Words, data.PracticeDirection, data.PracticeItemType,
            input.RangeStart, input.RangeEnd, input.SelectedWordIds);
        sessions.SaveSession(session);
        return PracticeStep.From(session);
    }

    [HttpGet("{sessionId}")]
    public ActionResult<PracticeStep> Session(string sessionId) =>
        sessions.FindSession(sessionId, UserId) is { } session ? PracticeStep.From(session) : NotFound();

    [HttpPost("answer")]
    public async Task<ActionResult<TypingFeedback>> Submit(TypingSubmission answer, CancellationToken ct)
    {
        var session = sessions.FindSession(answer.SessionId, UserId);
        if (session is null) return NotFound("Typing session expired.");
        TypingFeedback feedback;
        bool completed;
        lock (session)
        {
            if (answer.ExpectedIndex != session.CurrentIndex || session.CurrentIndex >= session.Words.Count)
                return Conflict("This prompt has changed. Reload to continue.");
            var result = sessions.SubmitAnswer(session, answer.UserAnswer);
            completed = session.CurrentIndex >= session.Words.Count && !session.AttemptRecorded;
            if (completed) session.AttemptRecorded = true;
            sessions.SaveSession(session);
            feedback = new(PracticeStep.From(session), result.IsCorrect, result.CorrectAnswer,
                result.ExampleSentence, result.ExampleTranslation);
        }
        if (completed) await attempts.RecordTypingAttemptAsync(session, ct);
        return feedback;
    }

    [HttpPost("{sessionId}/retry")]
    public ActionResult<PracticeStep> RestartIncorrect(string sessionId)
    {
        var session = sessions.FindSession(sessionId, UserId);
        if (session is null) return NotFound();
        TypingWordData[] missed;
        lock (session) missed = session.IncorrectWords.ToArray();
        if (missed.Length == 0) return BadRequest("There are no missed items.");
        var retry = sessions.StartSession(UserId, session.QuizId, session.QuizName, session.SourceLanguage, session.TargetLanguage,
            missed.Length, missed, session.PracticeDirection, session.PracticeItemType) with { CanResumeFromSettings = false };
        sessions.SaveSession(retry);
        return PracticeStep.From(retry);
    }
}
