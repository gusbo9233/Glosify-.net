using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Glosify.Contracts;
using Xunit;

namespace Glosify.Tests;

internal static class BrowserApi
{
    internal static async Task<BrowserSession> SessionAsync(this HttpClient client) =>
        Assert.IsType<BrowserSession>(await client.GetFromJsonAsync<BrowserSession>("/api/web/session"));

    internal static async Task SetWebAntiforgeryAsync(this HttpClient client, bool manualCookies = false)
    {
        using var response = await client.GetAsync("/api/web/session/antiforgery");
        response.EnsureSuccessStatusCode();
        Assert.True(response.Headers.CacheControl?.NoStore);
        var token = Assert.IsType<RequestToken>(await response.Content.ReadFromJsonAsync<RequestToken>());
        Assert.False(string.IsNullOrWhiteSpace(token.Token));
        client.DefaultRequestHeaders.Remove("RequestVerificationToken");
        client.DefaultRequestHeaders.Add("RequestVerificationToken", token.Token);
        if (!manualCookies || !response.Headers.TryGetValues("Set-Cookie", out var setCookies)) return;
        var cookies = client.DefaultRequestHeaders.TryGetValues("Cookie", out var old)
            ? old.SelectMany(value => value.Split("; ")).ToList()
            : [];
        foreach (var header in setCookies)
        {
            var pair = header.Split(';')[0];
            cookies.RemoveAll(item => item.StartsWith(pair.Split('=')[0] + "=", StringComparison.Ordinal));
            cookies.Add(pair);
        }
        client.DefaultRequestHeaders.Remove("Cookie");
        client.DefaultRequestHeaders.Add("Cookie", string.Join("; ", cookies));
    }

    internal static async Task<JsonElement> AssertProblemAsync(this HttpResponseMessage response, HttpStatusCode expected)
    {
        Assert.Equal(expected, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((int)expected, problem.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("code").GetString()));
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("traceId").GetString()));
        return problem;
    }
}
