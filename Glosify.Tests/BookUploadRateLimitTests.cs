using System.Security.Claims;
using Glosify.Extensions;
using Glosify.Services.Payments;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit;

namespace Glosify.Tests;

public sealed class BookUploadRateLimitTests
{
    [Theory]
    [InlineData("/signin-google", false)]
    [InlineData("/signin-google", true)]
    [InlineData("/signin-microsoft", false)]
    [InlineData("/signin-microsoft", true)]
    public async Task OAuthProtocolRequestsConsumeOnePermitAcrossTheFullPipeline(string path, bool configured)
    {
        using var factory = new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                foreach (var provider in new[] { "Google", "Microsoft" })
                {
                    builder.UseSetting($"Authentication:{provider}:ClientId", configured ? "test-client" : "");
                    builder.UseSetting($"Authentication:{provider}:ClientSecret", configured ? "test-secret" : "");
                }
            });
        using var client = factory.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        for (var i = 0; i < 20; i++)
        {
            using var response = await client.GetAsync(path);
            Assert.NotEqual(System.Net.HttpStatusCode.TooManyRequests, response.StatusCode);
        }
        using var rejected = await client.GetAsync(path);
        Assert.Equal(System.Net.HttpStatusCode.TooManyRequests, rejected.StatusCode);
        Assert.NotNull(rejected.Headers.RetryAfter);
    }

    [Theory]
    [InlineData("/signin-google")]
    [InlineData("/signin-microsoft")]
    [InlineData("/api/auth/external/google")]
    [InlineData("/Account/ExternalLoginCallback")]
    public async Task OAuthInitiationAndCallbacksHaveAnIpLimitEvenForGet(string path)
    {
        using var services = new ServiceCollection().AddLogging().AddGlosifyRateLimiting().BuildServiceProvider();
        var limiter = services.GetRequiredService<IOptions<RateLimiterOptions>>().Value.GlobalLimiter!;
        var context = CreateContext(path, "anonymous"); context.Request.Method = "GET";
        context.Connection.RemoteIpAddress = System.Net.IPAddress.Parse("192.0.2.5");
        for (var i = 0; i < 20; i++) { using var lease = await limiter.AcquireAsync(context, 1); Assert.True(lease.IsAcquired); }
        using var rejected = await limiter.AcquireAsync(context, 1); Assert.False(rejected.IsAcquired);
    }

    [Theory]
    [InlineData("/Account/Register")]
    [InlineData("/api/auth/register")]
    public async Task SixthRegistrationWithinHour_IsRejectedPerIp(string path)
    {
        using var services = new ServiceCollection()
            .AddLogging()
            .AddGlosifyRateLimiting()
            .BuildServiceProvider();
        var limiter = services.GetRequiredService<IOptions<RateLimiterOptions>>().Value.GlobalLimiter!;
        var context = CreateContext(path, "anonymous");
        context.Connection.RemoteIpAddress = System.Net.IPAddress.Parse("192.0.2.1");

        for (var attempt = 0; attempt < 5; attempt++)
        {
            using var lease = await limiter.AcquireAsync(context, 1);
            Assert.True(lease.IsAcquired);
        }

        using var rejected = await limiter.AcquireAsync(context, 1);
        Assert.False(rejected.IsAcquired);

        var otherIp = CreateContext(path, "anonymous");
        otherIp.Connection.RemoteIpAddress = System.Net.IPAddress.Parse("192.0.2.2");
        using var accepted = await limiter.AcquireAsync(otherIp, 1);
        Assert.True(accepted.IsAcquired);
    }

    [Theory]
    [InlineData("/Books/Upload")]
    [InlineData("/api/books")]
    public async Task FourthUploadWithinWindow_IsRejectedPerUser(string path)
    {
        using var services = new ServiceCollection()
            .AddLogging()
            .AddGlosifyRateLimiting()
            .BuildServiceProvider();
        var limiter = services.GetRequiredService<IOptions<RateLimiterOptions>>().Value.GlobalLimiter!;
        var context = CreateContext(path, "user-1");

        for (var attempt = 0; attempt < 3; attempt++)
        {
            using var lease = await limiter.AcquireAsync(context, 1);
            Assert.True(lease.IsAcquired);
        }

        using var rejected = await limiter.AcquireAsync(context, 1);
        Assert.False(rejected.IsAcquired);

        using var anotherUser = await limiter.AcquireAsync(CreateContext(path, "user-2"), 1);
        Assert.True(anotherUser.IsAcquired);
    }

    [Fact]
    public async Task Checkout_counts_requests_per_signed_in_user_and_requires_antiforgery()
    {
        using var app = new AvatarFixture
        {
            Overrides = services => services.PostConfigure<StripeOptions>(options => options.Enabled = false)
        };
        const string url = "/api/web/payments/checkout?packageKey=test";
        using var client = await app.Client("buyer");
        using var missing = await client.PostAsync(url, null);
        await missing.AssertProblemAsync(System.Net.HttpStatusCode.BadRequest);

        // A verified request reaches the disabled checkout action. No Stripe call is made.
        await app.Antiforgery(client);
        for (var attempt = 2; attempt <= 10; attempt++)
        {
            using var accepted = await client.PostAsync(url, null);
            await accepted.AssertProblemAsync(System.Net.HttpStatusCode.NotFound);
        }
        using var rejected = await client.PostAsync(url, null);
        Assert.Equal(System.Net.HttpStatusCode.TooManyRequests, rejected.StatusCode);
        Assert.NotNull(rejected.Headers.RetryAfter);

        using var other = await app.Client("other-buyer");
        await app.Antiforgery(other);
        using var available = await other.PostAsync(url, null);
        await available.AssertProblemAsync(System.Net.HttpStatusCode.NotFound);
    }

    [Theory]
    [InlineData("/api/web/payments/checkout")]
    [InlineData("/Payments/CreateCheckoutSession")]
    [InlineData("/api/web/Payments/Checkout/")]
    public async Task EleventhCheckoutCreationWithinWindow_IsRejectedPerUser(string path)
    {
        using var services = new ServiceCollection()
            .AddLogging()
            .AddGlosifyRateLimiting()
            .BuildServiceProvider();
        var limiter = services.GetRequiredService<IOptions<RateLimiterOptions>>().Value.GlobalLimiter!;
        var context = CreateContext(path, "user-1");

        for (var attempt = 0; attempt < 10; attempt++)
        {
            using var lease = await limiter.AcquireAsync(context, 1);
            Assert.True(lease.IsAcquired);
        }

        using var rejected = await limiter.AcquireAsync(CreateContext("/api/web/payments/checkout", "user-1"), 1);
        Assert.False(rejected.IsAcquired);

        using var anotherUser = await limiter.AcquireAsync(
            CreateContext(path, "user-2"),
            1);
        Assert.True(anotherUser.IsAcquired);
    }

    [Theory]
    [InlineData("/Assistant/Chats")]
    [InlineData("/api/assistant/chats")]
    [InlineData("/Quiz/11111111-1111-1111-1111-111111111111/Assistant/History")]
    public async Task SixtyFirstAssistantRequestWithinWindow_IsRejectedPerUser(string path)
    {
        using var services = new ServiceCollection()
            .AddLogging()
            .AddGlosifyRateLimiting()
            .BuildServiceProvider();
        var limiter = services.GetRequiredService<IOptions<RateLimiterOptions>>().Value.GlobalLimiter!;
        var context = CreateContext(path, "user-1");

        for (var attempt = 0; attempt < 60; attempt++)
        {
            using var lease = await limiter.AcquireAsync(context, 1);
            Assert.True(lease.IsAcquired);
        }

        using var rejected = await limiter.AcquireAsync(context, 1);
        Assert.False(rejected.IsAcquired);

        using var anotherUser = await limiter.AcquireAsync(CreateContext(path, "user-2"), 1);
        Assert.True(anotherUser.IsAcquired);
    }

    [Fact]
    public async Task AssistantStaticAsset_IsNotRateLimited()
    {
        using var services = new ServiceCollection()
            .AddLogging()
            .AddGlosifyRateLimiting()
            .BuildServiceProvider();
        var limiter = services.GetRequiredService<IOptions<RateLimiterOptions>>().Value.GlobalLimiter!;
        var context = CreateContext("/js/assistant.js", "user-1");

        for (var attempt = 0; attempt < 100; attempt++)
        {
            using var lease = await limiter.AcquireAsync(context, 1);
            Assert.True(lease.IsAcquired);
        }
    }

    [Fact]
    public async Task EleventhJsonImportAiRepairWithinWindow_IsRejectedPerUser()
    {
        using var services = new ServiceCollection()
            .AddLogging()
            .AddGlosifyRateLimiting()
            .BuildServiceProvider();
        var limiter = services.GetRequiredService<IOptions<RateLimiterOptions>>().Value.GlobalLimiter!;
        var context = CreateContext("/Quiz/RepairJsonImportWithAi", "user-1");

        for (var attempt = 0; attempt < 10; attempt++)
        {
            using var lease = await limiter.AcquireAsync(context, 1);
            Assert.True(lease.IsAcquired);
        }

        using var rejected = await limiter.AcquireAsync(context, 1);
        Assert.False(rejected.IsAcquired);

        using var anotherUser = await limiter.AcquireAsync(
            CreateContext("/Quiz/RepairJsonImportWithAi", "user-2"),
            1);
        Assert.True(anotherUser.IsAcquired);
    }

    [Fact]
    public async Task ThirtyFirstTextTranslationWithinMinute_IsRejectedPerUser()
    {
        using var services = new ServiceCollection()
            .AddLogging()
            .AddGlosifyRateLimiting()
            .BuildServiceProvider();
        var limiter = services.GetRequiredService<IOptions<RateLimiterOptions>>().Value.GlobalLimiter!;
        var context = CreateContext("/api/translator/translate", "user-1");

        for (var attempt = 0; attempt < 30; attempt++)
        {
            using var lease = await limiter.AcquireAsync(context, 1);
            Assert.True(lease.IsAcquired);
        }

        using var rejected = await limiter.AcquireAsync(context, 1);
        Assert.False(rejected.IsAcquired);

        using var anotherUser = await limiter.AcquireAsync(
            CreateContext("/api/translator/translate", "user-2"), 1);
        Assert.True(anotherUser.IsAcquired);
    }

    [Fact]
    public async Task ThirtyFirstSavedTranslationWithinMinute_IsRejectedPerUser()
    {
        using var services = new ServiceCollection()
            .AddLogging()
            .AddGlosifyRateLimiting()
            .BuildServiceProvider();
        var limiter = services.GetRequiredService<IOptions<RateLimiterOptions>>().Value.GlobalLimiter!;
        var context = CreateContext("/api/translator/saved-translations", "user-1");

        for (var attempt = 0; attempt < 30; attempt++)
        {
            using var lease = await limiter.AcquireAsync(context, 1);
            Assert.True(lease.IsAcquired);
        }

        using var rejected = await limiter.AcquireAsync(context, 1);
        Assert.False(rejected.IsAcquired);

        using var anotherUser = await limiter.AcquireAsync(
            CreateContext("/api/translator/saved-translations", "user-2"), 1);
        Assert.True(anotherUser.IsAcquired);
    }

    private static HttpContext CreateContext(string path, string userId)
    {
        var context = new DefaultHttpContext();
        context.Request.Method = HttpMethods.Post;
        context.Request.Path = path;
        context.User = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, userId)],
            "Test"));
        return context;
    }
}
