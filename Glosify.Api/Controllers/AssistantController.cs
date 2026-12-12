using Glosify.Contracts;
using Glosify.Extensions;
using Glosify.Filters;
using Glosify.Infrastructure.Api;
using Glosify.Models.Api;
using Glosify.Services;
using Glosify.Services.Ai;
using Glosify.Services.Ai.Assistant;
using Glosify.Services.Ai.Generation;
using Glosify.Services.Quizzes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Glosify.Controllers;

[Authorize]
[ApiController]
[Route("Quiz/{quizId:guid}/Assistant")]
[AiServiceExceptionFilter]
public class AssistantController : ControllerBase
{
    private readonly IAssistantOrchestrator _orchestrator;

    public AssistantController(IAssistantOrchestrator orchestrator)
    {
        _orchestrator = orchestrator;
    }

    [HttpGet("~/Assistant/History")]
    [HttpGet("~/api/web/assistant/History")]
    [ProducesResponseType<AssistantHistory>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GlobalHistory(CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var history = await _orchestrator.GetGlobalHistoryAsync(userId, cancellationToken);
        return Ok(history);
    }

    [HttpGet("~/Assistant/Chats")]
    [HttpGet("~/api/web/assistant/Chats")]
    [ProducesResponseType<AssistantChatList>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Chats(CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var chats = await _orchestrator.ListChatsAsync(userId, cancellationToken);
        return Ok(new AssistantChatList(chats));
    }

    [HttpPost("~/Assistant/Chats")]
    [HttpPost("~/api/web/assistant/Chats")]
    [ProducesResponseType<AssistantChatSummary>(StatusCodes.Status200OK)]
    public async Task<IActionResult> CreateChat([FromBody] ChatMutationInput? input, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var chat = await _orchestrator.CreateChatAsync(
            userId,
            input?.ContextQuizId,
            cancellationToken,
            input?.ContextTranscriptId,
            input?.ContextBookDocumentId);
        return Ok(chat);
    }

    [HttpPatch("~/Assistant/Chats/{threadId:guid}")]
    [HttpPatch("~/api/web/assistant/Chats/{threadId:guid}")]
    [ProducesResponseType<AssistantChatSummary>(StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateChat(Guid threadId, [FromBody] ChatMutationInput input, CancellationToken cancellationToken)
    {
        try
        {
            var userId = User.GetUserId();
            var chat = await _orchestrator.UpdateChatAsync(
                threadId,
                userId,
                input.Title,
                input.ContextQuizId,
                input.UpdateContext,
                cancellationToken,
                input.ContextTranscriptId,
                input.ContextBookDocumentId);
            return Ok(chat);
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpDelete("~/Assistant/Chats/{threadId:guid}")]
    [HttpDelete("~/api/web/assistant/Chats/{threadId:guid}")]
    public async Task<IActionResult> DeleteChat(Guid threadId, CancellationToken cancellationToken)
    {
        try
        {
            var userId = User.GetUserId();
            await _orchestrator.DeleteChatAsync(threadId, userId, cancellationToken);
            return Ok();
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpGet("~/Assistant/Chats/{threadId:guid}/History")]
    [HttpGet("~/api/web/assistant/Chats/{threadId:guid}/History")]
    [ProducesResponseType<AssistantHistory>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ChatHistory(Guid threadId, CancellationToken cancellationToken)
    {
        try
        {
            var userId = User.GetUserId();
            var history = await _orchestrator.GetChatHistoryAsync(threadId, userId, cancellationToken);
            return Ok(history);
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpPost("~/Assistant/Chats/{threadId:guid}/Send")]
    [HttpPost("~/api/web/assistant/Chats/{threadId:guid}/Send")]
    [ProducesResponseType<AssistantTurnResponse>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ChatSend(Guid threadId, [FromBody] SendMessageInput input, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(input?.Message))
        {
            return BadRequest(new { error = "Type a message first." });
        }

        try
        {
            var userId = User.GetUserId();
            var response = await _orchestrator.SendChatMessageAsync(
                threadId,
                userId,
                input.Message,
                input.ContextQuizId,
                input.FocusedWordId,
                input.DocumentContext is null
                    ? null
                    : new AssistantDocumentContext(input.DocumentContext.DocumentId, input.DocumentContext.PageNumber),
                cancellationToken,
                input.TranscriptId,
                input.BookDocumentId,
                input.TranscriptContext is null
                    ? null
                    : new AssistantTranscriptPageContext(input.TranscriptContext.Page, input.TranscriptContext.Stream));

            return Ok(response);
        }
        catch (InvalidOperationException ex) when (
            ex is not InsufficientAiCreditsException
            and not MonthlyAiBudgetExceededException
            and not AssistantTurnInProgressException
            and not GenerativeAiDependencyUnavailableException
            and not GenerativeAiUpstreamException)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("~/Assistant/Send")]
    [HttpPost("~/api/web/assistant/Send")]
    [ProducesResponseType<AssistantTurnResponse>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GlobalSend([FromBody] SendMessageInput input, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(input?.Message))
        {
            return BadRequest(new { error = "Type a message first." });
        }

        var userId = User.GetUserId();
        var response = await _orchestrator.SendGlobalMessageAsync(
            userId,
            input.Message,
            input.DocumentContext is null
                ? null
                : new AssistantDocumentContext(input.DocumentContext.DocumentId, input.DocumentContext.PageNumber),
            cancellationToken);

        return Ok(response);
    }

    [HttpPost("~/Assistant/Apply/{messageId:guid}")]
    [HttpPost("~/api/web/assistant/Apply/{messageId:guid}")]
    [ProducesResponseType<AssistantApplyResult>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GlobalApply(Guid messageId, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();

        try
        {
            var applied = await _orchestrator.ApplyGlobalPendingChangesAsync(messageId, userId, cancellationToken);
            return Ok(applied);
        }
        catch (InvalidOperationException ex) when (
            ex is not CollectionParentNotFoundException
            and not CollectionNameConflictException
            and not QuizCollectionNotFoundException)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpPost("~/Assistant/Reject/{messageId:guid}")]
    [HttpPost("~/api/web/assistant/Reject/{messageId:guid}")]
    public async Task<IActionResult> GlobalReject(Guid messageId, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();

        try
        {
            await _orchestrator.RejectGlobalPendingChangesAsync(messageId, userId, cancellationToken);
            return Ok();
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpPost("~/Assistant/Reset")]
    [HttpPost("~/api/web/assistant/Reset")]
    public async Task<IActionResult> GlobalReset(CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        await _orchestrator.ResetGlobalSessionAsync(userId, cancellationToken);
        return Ok();
    }

    [HttpPut("~/Assistant/Turns/{turnId:guid}/Feedback")]
    [HttpPut("~/api/web/assistant/Turns/{turnId:guid}/Feedback")]
    [ProducesResponseType<AssistantFeedbackView>(StatusCodes.Status200OK)]
    public async Task<IActionResult> SaveFeedback(
        Guid turnId,
        [FromBody] AssistantFeedbackInput input,
        CancellationToken cancellationToken)
    {
        var feedback = await _orchestrator.SaveFeedbackAsync(
            turnId,
            User.GetUserId(),
            input.Rating,
            input.ReasonCodes,
            input.Comment,
            cancellationToken);
        return Ok(feedback);
    }

    [HttpDelete("~/Assistant/Turns/{turnId:guid}/Feedback")]
    [HttpDelete("~/api/web/assistant/Turns/{turnId:guid}/Feedback")]
    public async Task<IActionResult> DeleteFeedback(Guid turnId, CancellationToken cancellationToken)
    {
        await _orchestrator.DeleteFeedbackAsync(turnId, User.GetUserId(), cancellationToken);
        return NoContent();
    }

    [HttpPut("~/Assistant/Turns/{turnId:guid}/ClientMetrics")]
    [HttpPut("~/api/web/assistant/Turns/{turnId:guid}/ClientMetrics")]
    public async Task<IActionResult> SaveClientMetrics(
        Guid turnId,
        [FromBody] AssistantClientMetricsInput input,
        CancellationToken cancellationToken)
    {
        await _orchestrator.RecordClientDurationAsync(
            turnId,
            User.GetUserId(),
            input.ClientDurationMs,
            cancellationToken);
        return NoContent();
    }

    [HttpGet("History")]
    public async Task<IActionResult> History(Guid quizId, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var history = await _orchestrator.GetHistoryAsync(quizId, userId, cancellationToken);
        return Ok(history);
    }

    [HttpPost("Send")]
    public async Task<IActionResult> Send(Guid quizId, [FromBody] SendMessageInput input, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();

        if (string.IsNullOrWhiteSpace(input?.Message))
        {
            return BadRequest(new { error = "Type a message first." });
        }

        try
        {
            var response = await _orchestrator.SendMessageAsync(
                quizId,
                userId,
                input.Message,
                input.FocusedWordId,
                input.DocumentContext is null
                    ? null
                    : new AssistantDocumentContext(input.DocumentContext.DocumentId, input.DocumentContext.PageNumber),
                cancellationToken);
            return Ok(response);
        }
        catch (InvalidOperationException ex) when (
            ex is not InsufficientAiCreditsException
            and not MonthlyAiBudgetExceededException
            and not AssistantTurnInProgressException
            and not GenerativeAiDependencyUnavailableException
            and not GenerativeAiUpstreamException)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("Apply/{messageId:guid}")]
    public async Task<IActionResult> Apply(Guid quizId, Guid messageId, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();

        try
        {
            var applied = await _orchestrator.ApplyPendingChangesAsync(messageId, userId, cancellationToken);
            return Ok(applied);
        }
        catch (InvalidOperationException ex) when (
            ex is not CollectionParentNotFoundException
            and not CollectionNameConflictException
            and not QuizCollectionNotFoundException)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpPost("Reject/{messageId:guid}")]
    public async Task<IActionResult> Reject(Guid quizId, Guid messageId, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();

        try
        {
            await _orchestrator.RejectPendingChangesAsync(messageId, userId, cancellationToken);
            return Ok();
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }
}
