namespace Glosify.Extensions;

public static class SecurityHeaderExtensions
{
    /// <summary>
    /// Restricts the API and Identity pages to local assets. Configured form targets
    /// allow external authentication challenges without enabling third-party scripts.
    /// </summary>
    public static IApplicationBuilder UseGlosifySecurityHeaders(
        this IApplicationBuilder app,
        IConfiguration configuration)
    {
        var configuredFormActionOrigins = configuration
            .GetSection("Security:Csp:FormActionOrigins")
            .Get<string[]>() ?? [];
        var contentSecurityPolicy = BuildContentSecurityPolicy(
            configuredFormActionOrigins);

        return app.Use(async (context, next) =>
        {
            var headers = context.Response.Headers;
            headers["X-Content-Type-Options"] = "nosniff";
            headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
            headers["Content-Security-Policy"] = contentSecurityPolicy;
            headers["Permissions-Policy"] =
                "microphone=(), camera=(), geolocation=(), payment=(), usb=(), interest-cohort=()";
            await next();
        });
    }

    private static string BuildContentSecurityPolicy(IEnumerable<string> formActionOrigins)
    {
        var allowedFormActionSources = formActionOrigins
            .Select(NormalizeCspOrigin)
            .Where(origin => !string.IsNullOrWhiteSpace(origin))
            .Distinct(StringComparer.OrdinalIgnoreCase);

        var formActionDirective = string.Join(' ', ["'self'", .. allowedFormActionSources]);

        return
            "default-src 'self'; " +
            "script-src 'self'; " +
            "style-src 'self' 'unsafe-inline'; " +
            "font-src 'self'; " +
            "img-src 'self' data: blob:; " +
            "media-src 'self' blob:; " +
            "connect-src 'self'; " +
            "worker-src 'self'; " +
            "frame-ancestors 'none'; " +
            "base-uri 'self'; " +
            $"form-action {formActionDirective}";
    }

    private static string? NormalizeCspOrigin(string? origin)
    {
        if (!Uri.TryCreate(origin?.Trim(), UriKind.Absolute, out var uri))
        {
            return null;
        }

        if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
        {
            return null;
        }

        return uri.GetLeftPart(UriPartial.Authority);
    }
}
