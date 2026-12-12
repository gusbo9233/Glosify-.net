using Glosify.Infrastructure.Api;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Glosify.Tests;

public sealed class ApiExceptionFilterTests
{
    private const string SqlClientCancellation = "Operation cancelled by user.";

    [Fact]
    public void DisconnectedRead_PropagatesSqlClientCancellationToRequestMiddleware()
    {
        var failure = new InvalidOperationException(SqlClientCancellation);
        var context = Execute("GET", true, failure);

        var cancellation = Assert.IsType<OperationCanceledException>(context.Exception);
        Assert.Same(failure, cancellation.InnerException);
        Assert.Equal(context.HttpContext.RequestAborted, cancellation.CancellationToken);
        Assert.False(context.ExceptionHandled);
        Assert.Null(context.Result);
    }

    [Theory]
    [InlineData("GET", false, SqlClientCancellation)]
    [InlineData("POST", true, SqlClientCancellation)]
    [InlineData("GET", true, "Something went wrong while reading a card.")]
    public void OtherFailures_RetainSanitizedServerError(string method, bool aborted, string message)
    {
        var context = Execute(method, aborted, new InvalidOperationException(message));

        Assert.True(context.ExceptionHandled);
        var result = Assert.IsType<ObjectResult>(context.Result);
        Assert.Equal(StatusCodes.Status500InternalServerError, result.StatusCode);
        var problem = Assert.IsType<ProblemDetails>(result.Value);
        Assert.Equal(ApiErrorCodes.Unexpected, problem.Extensions["code"]);
        Assert.NotEqual(message, problem.Detail);
    }

    [Fact]
    public void DatabaseTimeout_StillReportsDependencyFailureAfterDisconnect()
    {
        var context = Execute("GET", true, new TimeoutException());

        Assert.True(context.ExceptionHandled);
        var result = Assert.IsType<ObjectResult>(context.Result);
        Assert.Equal(StatusCodes.Status503ServiceUnavailable, result.StatusCode);
        var problem = Assert.IsType<ProblemDetails>(result.Value);
        Assert.Equal(ApiErrorCodes.DependencyUnavailable, problem.Extensions["code"]);
    }

    private static ExceptionContext Execute(string method, bool aborted, Exception exception)
    {
        var http = new DefaultHttpContext { RequestAborted = new CancellationToken(aborted) };
        http.Request.Method = method;
        http.Request.Headers.Accept = "application/json";
        var context = new ExceptionContext(new ActionContext(http, new RouteData(), new ActionDescriptor()), [])
        {
            Exception = exception,
        };
        new ApiExceptionFilter(NullLogger<ApiExceptionFilter>.Instance).OnException(context);
        return context;
    }
}
