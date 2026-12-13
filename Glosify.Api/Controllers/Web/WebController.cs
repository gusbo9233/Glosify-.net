using Glosify.Extensions;
using Glosify.Infrastructure.Api;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Glosify.Controllers.Web;

// The default Identity application cookie and global antiforgery filter apply.
// Never inherit the mobile API's bearer-only, antiforgery-exempt base here.
[ApiController]
[Authorize]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public abstract class WebController : ControllerBase
{
    protected string UserId => User.GetUserId();

    protected ObjectResult MissingLanguage() => GlosifyProblemDetails.Result(
        HttpContext, StatusCodes.Status409Conflict, "language_required", "Choose a learning language first.");
}
