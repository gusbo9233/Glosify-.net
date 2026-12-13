using System.Globalization;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Glosify.Infrastructure.Api;
using Microsoft.AspNetCore.HttpOverrides;

namespace Glosify.Infrastructure;

public static class TrustedForwarding
{
    private const string VisitorHeader = "X-Glosify-Visitor";

    public static void UseTrustedForwarding(this IApplicationBuilder app, IConfiguration configuration)
    {
        app.UseForwardedHeaders(Create(configuration));
        var key = configuration["ForwardedHeaders:VercelKey"];
        if (string.IsNullOrEmpty(key)) return;
        if (!configuration.GetValue<bool>("ForwardedHeaders:FlyProxy") || key.Length < 32)
            throw new InvalidOperationException("Vercel forwarding requires Fly proxy mode and a private key of at least 32 characters.");

        var bytes = Encoding.UTF8.GetBytes(key);
        app.Use(async (context, next) =>
        {
            // Direct clients use Fly's address. The browser's Google flow must
            // arrive through our frontend, including the return from Google.
            var path = context.Request.Path;
            if (!ApplyVisitor(context, bytes, DateTimeOffset.UtcNow.ToUnixTimeSeconds())
                && (path.StartsWithSegments("/Account/ExternalLogin")
                    || path.StartsWithSegments("/Account/ExternalLoginCallback")
                    || path.StartsWithSegments("/signin-google")
                    || path.StartsWithSegments("/signin-microsoft")))
            {
                await GlosifyProblemDetails.WriteAsync(context, 403, "invalid_origin", "Start sign-in on the website.");
                return;
            }
            await next();
        });
    }

    internal static bool ApplyVisitor(HttpContext context, byte[] key, long now)
    {
        var headers = context.Request.Headers;
        if (!headers.TryGetValue(VisitorHeader, out var values)) return false;
        headers.Remove(VisitorHeader);
        if (values.Count != 1 || values[0] is not { Length: <= 128 } proof) return false;
        var parts = proof.Split('|');
        if (parts.Length != 3 || parts[2].Length != 64
            || !long.TryParse(parts[0], NumberStyles.None, CultureInfo.InvariantCulture, out var signedAt)
            || signedAt < now - 60 || signedAt > now + 60
            || !IPAddress.TryParse(parts[1], out var visitor)) return false;

        var mac = HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(parts[0] + "|" + parts[1]));
        if (!CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(Convert.ToHexStringLower(mac)),
                Encoding.ASCII.GetBytes(parts[2]))) return false;

        context.Connection.RemoteIpAddress = visitor;
        return true;
    }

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
