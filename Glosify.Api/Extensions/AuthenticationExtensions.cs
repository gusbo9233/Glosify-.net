using Glosify.Data;
using Glosify.Infrastructure.Api;
using Glosify.Models;
using Glosify.Models.Entities;
using Glosify.Localization;
using Glosify.Services.Auth;
using Glosify.Services.Language;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Authorization.Policy;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;

namespace Glosify.Extensions;

public static class AuthenticationExtensions
{
    public static IApplicationBuilder UseGlosifyEndpointAuthentication(this IApplicationBuilder app)
    {
        return app.Use(async (context, next) =>
        {
            var endpoint = context.GetEndpoint();
            if (endpoint is not null)
            {
                var policy = await AuthorizationPolicy.CombineAsync(
                    context.RequestServices.GetRequiredService<IAuthorizationPolicyProvider>(),
                    endpoint.Metadata.GetOrderedMetadata<IAuthorizeData>(),
                    endpoint.Metadata.GetOrderedMetadata<AuthorizationPolicy>());
                if (policy?.AuthenticationSchemes.Count > 0)
                {
                    // UseAuthentication only runs the default cookie scheme. Resolve
                    // the endpoint's explicit schemes before localization and rate
                    // limiting, including clearing a cookie principal on bearer-only
                    // endpoints when no valid bearer token is supplied. Authorization
                    // still runs normally after the limiter, even for failed attempts.
                    await context.RequestServices.GetRequiredService<IPolicyEvaluator>()
                        .AuthenticateAsync(policy, context);
                }
            }

            await next();
        });
    }

    /// <summary>
    /// Cookie sign-in for the web app, bearer tokens for the mobile client, and the two
    /// external providers, each registered only when its credentials are configured.
    /// </summary>
    public static IServiceCollection AddGlosifyAuthentication(
        this IServiceCollection services,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        services.AddGlobeGlotterSharedAuth(configuration, environment);
        // The proxy restores HTTPS before the session endpoint issues its CSRF cookie.
        // Local HTTP browser tests still need to send that cookie on the next request.
        services.AddAntiforgery(options => options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest);

        // Add Identity
        services.AddDefaultIdentity<ApplicationUser>(options =>
        {
            // Off by default because registration has no email-confirmation flow yet;
            // a deployment that adds an IEmailSender can flip this without a code change.
            options.SignIn.RequireConfirmedAccount =
                configuration.GetValue("Identity:RequireConfirmedAccount", false);
        })
            .AddEntityFrameworkStores<GlosifyContext>()
            .AddDefaultTokenProviders()
            // Enables MapIdentityApi (token-based register/login/refresh) for the mobile app,
            // backed by the same user store as the cookie-based web sign-in.
            .AddApiEndpoints();

        services.AddScoped<IUserClaimsPrincipalFactory<ApplicationUser>, DisplayCultureClaimsPrincipalFactory>();

        services.ConfigureApplicationCookie(options =>
        {
            options.LoginPath = "/login";
            if (configuration.GetValue<bool>("SharedAuth:Enabled"))
            {
                options.Cookie.Name = ".GlobeGlotter.Auth";
                options.Cookie.Domain = environment.IsDevelopment() ? null : ".globeglotter.app";
                options.Cookie.Path = "/";
            }
            var defaultLoginRedirect = options.Events.OnRedirectToLogin;
            var defaultAccessDeniedRedirect = options.Events.OnRedirectToAccessDenied;
            var defaultSigningIn = options.Events.OnSigningIn;
            options.Events.OnSigningIn = async context =>
            {
                await defaultSigningIn(context);
                // All successful application-cookie sign-ins pass here, including
                // external providers and Identity's two-factor flow.
                if (context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier) is { Length: > 0 } userId
                    && context.HttpContext.RequestServices.GetRequiredService<ILanguageContext>() is CookieLanguageContext languages)
                {
                    var demo = context.HttpContext.RequestServices.GetRequiredService<IOptions<DemoAccountOptions>>().Value;
                    var sharedDemo = demo.Enabled && !string.IsNullOrWhiteSpace(demo.Email)
                        && string.Equals(context.Principal.FindFirstValue(ClaimTypes.Email), demo.Email, StringComparison.OrdinalIgnoreCase);
                    // RefreshSignInAsync also raises this event. Only a guest entering
                    // a personal account should replace its saved learning language.
                    var importGuestSelection = context.HttpContext.User.Identity?.IsAuthenticated != true && !sharedDemo;
                    await languages.ApplySignInAsync(
                        context.HttpContext.RequestServices.GetRequiredService<IQuizLanguagePreferenceService>(),
                        userId,
                        importGuestSelection,
                        context.HttpContext.RequestAborted);
                }
            };
            options.Events.OnRedirectToLogin = context =>
            {
                // A method or content-type mismatch can select a framework endpoint
                // without ApiController metadata. Never send an API client to an HTML form.
                if (context.Request.Path.StartsWithSegments("/api/web"))
                {
                    context.Response.Headers.CacheControl = "no-store";
                    return GlosifyProblemDetails.WriteAsync(context.HttpContext, 401, ApiErrorCodes.Unauthorized, "Sign in to continue.");
                }
                if (context.Request.Path.StartsWithSegments("/api/game"))
                {
                    context.Response.Headers.CacheControl = "no-store";
                    return GlosifyProblemDetails.WriteAsync(context.HttpContext, 401, ApiErrorCodes.Unauthorized, "Sign in to access the game.");
                }
                return defaultLoginRedirect(context);
            };
            options.Events.OnRedirectToAccessDenied = context =>
            {
                if (context.Request.Path.StartsWithSegments("/api/web"))
                {
                    context.Response.Headers.CacheControl = "no-store";
                    return GlosifyProblemDetails.WriteAsync(context.HttpContext, 403, ApiErrorCodes.Forbidden, "Access denied.");
                }
                if (context.Request.Path.StartsWithSegments("/api/game"))
                {
                    context.Response.Headers.CacheControl = "no-store";
                    return GlosifyProblemDetails.WriteAsync(context.HttpContext, 403, ApiErrorCodes.Forbidden, "Game access requires an administrator.");
                }
                if (context.Request.Path == "/sso/game")
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                else return defaultAccessDeniedRedirect(context);
                return Task.CompletedTask;
            };
            options.AccessDeniedPath = "/Home/Error";
            // Stated rather than inherited. The defaults happen to be safe in production because
            // UseHttpsRedirection plus the forwarded X-Forwarded-Proto make every request HTTPS,
            // but that leaves the cookie's security depending on middleware ordering.
            // Development keeps SameAsRequest so the http:// launch profile can still sign in.
            options.Cookie.SecurePolicy = environment.IsDevelopment()
                ? CookieSecurePolicy.SameAsRequest
                : CookieSecurePolicy.Always;
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Lax;
            options.ExpireTimeSpan = TimeSpan.FromDays(14);
            options.SlidingExpiration = true;
        });

        var authenticationBuilder = services.AddAuthentication();
        authenticationBuilder.AddBearerToken(IdentityConstants.BearerScheme);
        var googleClientId = configuration["Authentication:Google:ClientId"];
        var googleClientSecret = configuration["Authentication:Google:ClientSecret"];
        var microsoftClientId = configuration["Authentication:Microsoft:ClientId"];
        var microsoftClientSecret = configuration["Authentication:Microsoft:ClientSecret"];
        if (!string.IsNullOrWhiteSpace(googleClientId) && !string.IsNullOrWhiteSpace(googleClientSecret))
        {
            void ConfigureGoogle(GoogleOptions options)
            {
                options.ClientId = googleClientId;
                options.ClientSecret = googleClientSecret;
                options.Events.OnRemoteFailure = context =>
                {
                    var logger = context.HttpContext.RequestServices
                        .GetRequiredService<ILoggerFactory>()
                        .CreateLogger("GoogleAuthentication");
                    logger.LogWarning(context.Failure, "Google external login failed.");

                    context.HandleResponse();
                    context.Response.Redirect(BuildExternalLoginFailurePath(
                        "Google",
                        context.Properties?.RedirectUri));
                    return Task.CompletedTask;
                };
            }

            var origin = configuration["Authentication:Google:PublicOrigin"];
            if (string.IsNullOrWhiteSpace(origin))
            {
                authenticationBuilder.AddGoogle(ConfigureGoogle);
            }
            else
            {
                services.AddSingleton(new GooglePublicOrigin(origin));
                authenticationBuilder.AddOAuth<GoogleOptions, PublicOriginGoogleHandler>(
                    GoogleDefaults.AuthenticationScheme, GoogleDefaults.DisplayName, ConfigureGoogle);
            }
        }

        if (!string.IsNullOrWhiteSpace(microsoftClientId) && !string.IsNullOrWhiteSpace(microsoftClientSecret))
        {
            authenticationBuilder.AddMicrosoftAccount(options =>
            {
                options.ClientId = microsoftClientId;
                options.ClientSecret = microsoftClientSecret;
                options.Events.OnRemoteFailure = context =>
                {
                    var logger = context.HttpContext.RequestServices
                        .GetRequiredService<ILoggerFactory>()
                        .CreateLogger("MicrosoftAuthentication");
                    logger.LogWarning(context.Failure, "Microsoft external login failed.");

                    context.HandleResponse();
                    context.Response.Redirect(BuildExternalLoginFailurePath(
                        "Microsoft",
                        context.Properties?.RedirectUri));
                    return Task.CompletedTask;
                };
            });
        }

        return services;
    }

    internal static string BuildExternalLoginFailurePath(string provider, string? callbackRedirectUri)
    {
        string? returnUrl = null;
        var queryIndex = callbackRedirectUri?.IndexOf('?') ?? -1;
        if (queryIndex >= 0 && queryIndex < callbackRedirectUri!.Length - 1)
        {
            var query = QueryHelpers.ParseQuery(callbackRedirectUri[(queryIndex + 1)..]);
            returnUrl = query.TryGetValue("returnUrl", out var value)
                ? value.FirstOrDefault()
                : null;
        }

        return QueryHelpers.AddQueryString("/login", new Dictionary<string, string?>
        {
            ["externalLoginError"] = provider,
            ["returnUrl"] = returnUrl,
        });
    }
}
