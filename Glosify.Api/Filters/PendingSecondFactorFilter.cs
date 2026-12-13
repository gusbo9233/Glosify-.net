using Glosify.Models.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.AspNetCore.WebUtilities;

namespace Glosify.Filters;

// Identity's code entry pages require a pending sign-in. A refreshed tab can
// outlive the short-lived challenge cookie, including during a recovery flow.
public sealed class PendingSecondFactorFilter(
    SignInManager<ApplicationUser> signIn,
    IUrlHelperFactory urls) : IAsyncPageFilter
{
    public Task OnPageHandlerSelectionAsync(PageHandlerSelectedContext context) => Task.CompletedTask;

    public async Task OnPageHandlerExecutionAsync(PageHandlerExecutingContext context, PageHandlerExecutionDelegate next)
    {
        if (await signIn.GetTwoFactorAuthenticationUserAsync() is not null)
        {
            await next();
            return;
        }

        var returnUrl = context.HttpContext.Request.Query["returnUrl"].ToString();
        context.Result = new LocalRedirectResult(urls.GetUrlHelper(context).IsLocalUrl(returnUrl)
            ? QueryHelpers.AddQueryString("/login", "returnUrl", returnUrl)
            : "/login");
    }
}
