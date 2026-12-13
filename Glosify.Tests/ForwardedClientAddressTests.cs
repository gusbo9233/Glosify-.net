using System.Net;
using Glosify.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Glosify.Tests;

public sealed class ForwardedClientAddressTests
{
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
