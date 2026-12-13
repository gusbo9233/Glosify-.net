using System.Net;
using Microsoft.AspNetCore.HttpOverrides;

namespace Glosify.Infrastructure;

public static class TrustedForwarding
{
    public static ForwardedHeadersOptions Create(IConfiguration configuration)
    {
        var options = new ForwardedHeadersOptions
        {
            ForwardLimit = 1,
            ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedHost,
        };
        if (configuration.GetValue<bool>("ForwardedHeaders:FlyProxy"))
        {
            if (string.IsNullOrWhiteSpace(configuration["FLY_APP_NAME"])
                || string.IsNullOrWhiteSpace(configuration["FLY_MACHINE_ID"]))
                throw new InvalidOperationException("Fly proxy forwarding requires a Fly Machine.");

            // Fly Proxy uses IPv4 for its final hop. Direct private-network peers use IPv6.
            // Keep the HTTP listener IPv4-only and the original, host-filtered Host header.
            // Fly appends the app's public IP to X-Forwarded-For, so use its client header.
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
            options.KnownIPNetworks.Add(new(IPAddress.Any, 0));
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.ForwardedForHeaderName = "Fly-Client-IP";
            options.RequireHeaderSymmetry = true;
        }
        // App Service's front end is the forwarding boundary; its addresses are
        // dynamic. Other hosts retain loopback plus explicitly trusted proxies.
        else if (!string.IsNullOrWhiteSpace(configuration["WEBSITE_INSTANCE_ID"]))
        {
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
        }
        else
        {
            foreach (var proxy in configuration.GetSection("ForwardedHeaders:KnownProxies").Get<string[]>() ?? [])
                options.KnownProxies.Add(IPAddress.Parse(proxy));
        }
        foreach (var host in (configuration["AllowedHosts"] ?? "").Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            options.AllowedHosts.Add(host);
        return options;
    }
}
