using Glosify.Services;
using Glosify.Services.Ai;
using Glosify.Services.Ai.Generation;
using Glosify.Services.Ai.Assistant;
using Glosify.Services.Anki;
using Glosify.Services.Books;
using Glosify.Services.Quizzes;
using Glosify.Services.RealtimeTranslation;
using Glosify.Services.Translator;

namespace Glosify.Infrastructure.Api;

public readonly record struct ApiError(int StatusCode, string Code, string Detail);

public static class ApiExceptionMapper
{
    public static ApiError? Map(Exception exception) => exception switch
    {
        Glosify.Services.Avatar.AvatarException avatar => new ApiError(avatar.Status, GlosifyProblemDetails.CodeForStatus(avatar.Status), avatar.Message),
        Glosify.Services.Abuse.ResourceQuotaException quota => new ApiError(quota.StatusCode, quota.Code,
            new Glosify.Localization.UiTextStringLocalizer()[quota.MessageKey].Value),
        Glosify.Services.Abuse.SignupLimitException => Error(429, ApiErrorCodes.RateLimited, exception),
        CollectionParentNotFoundException => Error(400, ApiErrorCodes.CollectionParentNotFound, exception),
        CollectionNameConflictException => Error(409, ApiErrorCodes.CollectionNameConflict, exception),
        QuizCollectionNotFoundException => Error(400, ApiErrorCodes.QuizCollectionNotFound, exception),
        QuizJsonImportValidationException => Error(400, ApiErrorCodes.ValidationFailed, exception),
        AnkiReviewConflictException => Error(409, ApiErrorCodes.Conflict, exception),
        AnkiValidationException => Error(400, ApiErrorCodes.ValidationFailed, exception),
        QuizJsonImportAiUnprocessableException => Error(422, ApiErrorCodes.UnprocessableEntity, exception),
        AssistantTurnInProgressException => Error(409, ApiErrorCodes.Conflict, exception),
        Glosify.Services.Ai.Assistant.Runtime.AssistantRunConflictException => Error(409, ApiErrorCodes.Conflict, exception),
        AssistantFeedbackValidationException => Error(400, ApiErrorCodes.BadRequest, exception),
        AssistantTurnNotFoundException => new ApiError(
            404,
            ApiErrorCodes.NotFound,
            "Assistant turn not found."),
        InsufficientAiCreditsException => new ApiError(402, ApiErrorCodes.PaymentRequired,
            new Glosify.Localization.UiTextStringLocalizer()["Payments.InsufficientExactBalance"].Value),
        PaidServicesBudgetExhaustedException => Error(503, ApiErrorCodes.PaidServicesBudgetExhausted, exception),
        GenerativeAiValidationException => Error(400, ApiErrorCodes.ValidationFailed, exception),
        GenerativeAiDependencyUnavailableException => Error(503, ApiErrorCodes.DependencyUnavailable, exception),
        GenerativeAiTimeoutException => Error(504, ApiErrorCodes.Timeout, exception),
        GenerativeAiUpstreamException => Error(502, ApiErrorCodes.UpstreamFailure, exception),
        BookPageTranslationValidationException => Error(400, ApiErrorCodes.ValidationFailed, exception),
        BookPageTranslationNotFoundException => Error(404, ApiErrorCodes.NotFound, exception),
        BookPageTranslationUnavailableException => Error(422, ApiErrorCodes.UnprocessableEntity, exception),
        RealtimeTranslationValidationException => Error(400, ApiErrorCodes.ValidationFailed, exception),
        RealtimeTranslationNotFoundException => Error(404, ApiErrorCodes.NotFound, exception),
        RealtimeTranslationConflictException => Error(409, ApiErrorCodes.Conflict, exception),
        RealtimeTranslationExpiredException => Error(410, ApiErrorCodes.Gone, exception),
        RealtimeTranslationUnavailableException => Error(503, ApiErrorCodes.DependencyUnavailable, exception),
        RealtimeTranslationUpstreamException => Error(502, ApiErrorCodes.UpstreamFailure, exception),
        TextTranslationValidationException => Error(400, ApiErrorCodes.ValidationFailed, exception),
        SavedTranslationNotFoundException => Error(404, ApiErrorCodes.NotFound, exception),
        QuizNotFoundException => Error(404, ApiErrorCodes.NotFound, exception),
        UnauthorizedAccessException => new ApiError(403, ApiErrorCodes.Forbidden, "You do not have access to this resource."),
        _ => null,
    };

    private static ApiError Error(int statusCode, string code, Exception exception) =>
        new(statusCode, code, exception.Message);
}
