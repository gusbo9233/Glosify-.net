using System.Net;
using System.Security.Cryptography;
using System.Text;
using Glosify.Extensions;
using Glosify.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Glosify.Tests;

public sealed class ForwardedClientAddressTests
{
    private static readonly string SigningKey = new('a', 64);
    private const long Now = 1_800_000_000;

    [Theory]
    [InlineData("192.0.2.7")]
    [InlineData("2001:db8::7")]
    public void VisitorsBehindTheSameFlyAndVercelProxiesKeepDistinctAddresses(string visitor)
    {
        var context = new DefaultHttpContext();
        context.Connection.RemoteIpAddress = IPAddress.Parse("192.0.2.40");
        context.Request.Headers["X-Glosify-Visitor"] = Sign(visitor, Now);
        Assert.True(TrustedForwarding.ApplyVisitor(context, Encoding.UTF8.GetBytes(SigningKey), Now));
        Assert.Equal(IPAddress.Parse(visitor), context.Connection.RemoteIpAddress);
        Assert.False(context.Request.Headers.ContainsKey("X-Glosify-Visitor"));
    }

    [Fact]
    public void OnlyOneFreshAuthenticAddressCanOverrideTheFlyClient()
    {
        const string address = "192.0.2.17";
        var proof = Sign(address, Now);
        foreach (var value in new[] {
            "", address, proof.Replace(address, "192.0.2.99"), Sign("not-an-address", Now),
            Sign(address, Now - 61), Sign(address, Now + 61), proof + "," + proof,
            proof[..^1], proof[..^2] + "!!", Sign(address, long.MinValue)
        })
        {
            var context = new DefaultHttpContext();
            context.Connection.RemoteIpAddress = IPAddress.Loopback;
            context.Request.Headers["X-Glosify-Visitor"] = value;
            context.Request.Headers["X-Forwarded-For"] = address;
            context.Request.Headers["X-Real-IP"] = address;
            Assert.False(TrustedForwarding.ApplyVisitor(context, Encoding.UTF8.GetBytes(SigningKey), Now));
            Assert.Equal(IPAddress.Loopback, context.Connection.RemoteIpAddress);
        }
    }

    private static string Sign(string address, long timestamp)
    {
        var message = $"{timestamp}|{address}";
        var mac = HMACSHA256.HashData(Encoding.UTF8.GetBytes(SigningKey), Encoding.UTF8.GetBytes(message));
        return $"{message}|{Convert.ToHexStringLower(mac)}";
    }

    [Fact]
    public async Task VerifiedBrowsersHaveSeparateOAuthLimitsEvenBehindOneVercelAddress()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["FLY_APP_NAME"] = "test",
            ["FLY_MACHINE_ID"] = "test",
            ["ForwardedHeaders:FlyProxy"] = "true",
            ["ForwardedHeaders:VercelKey"] = SigningKey,
        }).Build();
        using var services = new ServiceCollection().AddLogging().AddMetrics().AddGlosifyRateLimiting().BuildServiceProvider();
        var app = new ApplicationBuilder(services);
        app.UseTrustedForwarding(config);
        app.UseRateLimiter();
        app.Run(_ => Task.CompletedTask);
        var pipeline = app.Build();
        async Task<int> Visit(string? address)
        {
            var context = new DefaultHttpContext { RequestServices = services };
            context.Connection.RemoteIpAddress = IPAddress.Parse("172.19.1.1");
            context.Request.Method = HttpMethods.Get;
            context.Request.Path = "/signin-google";
            context.Request.Headers["Fly-Client-IP"] = "192.0.2.40";
            context.Request.Headers["X-Forwarded-Proto"] = "https";
            if (address != null)
                context.Request.Headers["X-Glosify-Visitor"] = Sign(address, DateTimeOffset.UtcNow.ToUnixTimeSeconds());
            await pipeline(context);
            return context.Response.StatusCode;
        }

        Assert.Equal(403, await Visit(null));
        for (var i = 0; i < 20; i++) Assert.Equal(200, await Visit("192.0.2.1"));
        Assert.Equal(429, await Visit("192.0.2.1"));
        Assert.Equal(200, await Visit("192.0.2.2"));
    }

    [Theory]
    [InlineData(false, false, "10.0.0.2")]
    [InlineData(false, true, "203.0.113.8")]
    [InlineData(true, false, "203.0.113.8")]
    public async Task OnlyTheTrustedBoundaryCanForwardOneClientHop(bool appService, bool trustedProxy, string expected)
    {
        var settings = new Dictionary<string, string?> { ["AllowedHosts"] = "app.example" };
        if (appService) settings["WEBSITE_INSTANCE_ID"] = "test-instance";
        if (trustedProxy) settings["ForwardedHeaders:KnownProxies:0"] = "10.0.0.2";
        var context = await Forward(settings, "10.0.0.2", "198.51.100.99, 203.0.113.8");
        Assert.Equal(IPAddress.Parse(expected), context.Connection.RemoteIpAddress);
    }

    [Fact]
    public async Task ForwardedHostMustMatchTheApplicationsHostAllowlist()
    {
        var context = await Forward(new() { ["WEBSITE_INSTANCE_ID"] = "test-instance", ["AllowedHosts"] = "app.example" },
            "10.0.0.2", "203.0.113.8", "attacker.example");
        Assert.Equal("app.example", context.Request.Host.Value);
    }

    [Theory]
    [InlineData("172.19.1.1", "2001:db8::8", "https")]
    [InlineData("::ffff:172.19.1.1", "2001:db8::8", "https")]
    [InlineData("fdaa:1234::2", "fdaa:1234::2", "http")]
    public async Task FlyOnlyAcceptsTheEdgeClientHeaderFromTheIPv4Proxy(string peer, string client, string scheme)
    {
        var settings = new Dictionary<string, string?>
        {
            ["FLY_APP_NAME"] = "trial",
            ["FLY_MACHINE_ID"] = "machine",
            ["ForwardedHeaders:FlyProxy"] = "true",
            ["AllowedHosts"] = "app.example;other.example",
        };
        var context = await Forward(settings, peer, "198.51.100.99, 203.0.113.8", "other.example", "2001:db8::8");

        Assert.Equal(IPAddress.Parse(client), context.Connection.RemoteIpAddress);
        Assert.Equal(scheme, context.Request.Scheme);
        Assert.Equal("app.example", context.Request.Host.Value);
    }

    [Fact]
    public async Task FlyMachineVariablesAloneDoNotEnableProxyTrust()
    {
        var context = await Forward(new() { ["FLY_APP_NAME"] = "trial", ["FLY_MACHINE_ID"] = "machine" },
            "172.19.1.1", "203.0.113.8", flyClient: "2001:db8::8");

        Assert.Equal(IPAddress.Parse("172.19.1.1"), context.Connection.RemoteIpAddress);
        Assert.Equal("http", context.Request.Scheme);
    }

    [Fact]
    public void FlyProxyModeRequiresAFlyMachine()
    {
        var settings = new Dictionary<string, string?> { ["ForwardedHeaders:FlyProxy"] = "true" };
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();

        Assert.Throws<InvalidOperationException>(() => TrustedForwarding.Create(configuration));
    }

    private static async Task<DefaultHttpContext> Forward(Dictionary<string, string?> settings, string remote, string forwarded,
        string? host = null, string? flyClient = null)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        using var services = new ServiceCollection().AddLogging().BuildServiceProvider();
        var app = new ApplicationBuilder(services);
        app.UseForwardedHeaders(TrustedForwarding.Create(configuration));
        app.Run(_ => Task.CompletedTask);
        var context = new DefaultHttpContext { RequestServices = services };
        context.Connection.RemoteIpAddress = IPAddress.Parse(remote);
        context.Request.Scheme = "http";
        context.Request.Host = new HostString("app.example");
        context.Request.Headers["X-Forwarded-For"] = forwarded;
        if (host is not null) context.Request.Headers["X-Forwarded-Host"] = host;
        if (flyClient is not null)
        {
            context.Request.Headers["Fly-Client-IP"] = flyClient;
            context.Request.Headers["X-Forwarded-Proto"] = "https";
        }
        await app.Build()(context);
        return context;
    }
}
