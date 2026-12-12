using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Glosify.Tests;

/// <summary>
/// Identity UI protects its account-management pages with
/// <c>AuthorizeAreaFolder</c>/<c>AuthorizeAreaPage</c> conventions rather than
/// <c>[Authorize]</c> attributes. Mapping Razor Pages with a blanket
/// <c>AllowAnonymous()</c> adds <c>IAllowAnonymous</c> metadata, which short-circuits the
/// authorization middleware and silently drops those conventions. These tests pin both
/// halves: the managed pages stay closed, and sign-in stays open.
/// </summary>
public sealed class IdentityPageAuthorizationTests
{
    [Theory]
    [InlineData("/Identity/Account/Manage")]
    [InlineData("/Identity/Account/Manage/ChangePassword")]
    [InlineData("/Identity/Account/Manage/PersonalData")]
    public async Task ManagePages_ChallengeAnonymousUsers(string path)
    {
        using var factory = new WebApplicationFactory<Program>();
        var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync(path);

        Assert.Equal(System.Net.HttpStatusCode.Redirect, response.StatusCode);
        Assert.Contains(
            "/login",
            response.Headers.Location?.OriginalString ?? string.Empty,
            StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData("LoginWith2fa")]
    [InlineData("LoginWithRecoveryCode")]
    public async Task Expired_second_factor_challenge_restarts_sign_in_with_local_return_only(string page)
    {
        using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        var path = $"/Identity/Account/{page}";
        const string target = "/quizzes?mode=typing&page=2";
        using var local = await client.GetAsync($"{path}?returnUrl={Uri.EscapeDataString(target)}");
        Assert.Equal(System.Net.HttpStatusCode.Redirect, local.StatusCode);
        Assert.Equal("/login?returnUrl=" + Uri.EscapeDataString(target), local.Headers.Location?.OriginalString);
        using var external = await client.GetAsync($"{path}?returnUrl=https://example.invalid");
        Assert.Equal(System.Net.HttpStatusCode.Redirect, external.StatusCode);
        Assert.Equal("/login", external.Headers.Location?.OriginalString);
    }

    [Fact]
    public async Task SignInPage_RemainsAnonymous()
    {
        using var factory = new WebApplicationFactory<Program>();
        var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync("/login");

        response.EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task IdentityRegisterPage_RemainsAnonymous()
    {
        using var factory = new WebApplicationFactory<Program>();
        var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync("/Identity/Account/Register");

        Assert.Equal(System.Net.HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("/Account/Register", response.Headers.Location?.OriginalString);
    }
}
