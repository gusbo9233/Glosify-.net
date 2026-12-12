using Glosify.Contracts;
using Glosify.Controllers.Web;
using Glosify.Services.Guest;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Glosify.Controllers;

[AllowAnonymous]
[Route("api/web/guest")]
public sealed class PreviewController : WebController
{
    [HttpGet]
    public ActionResult<StarterSample> Sample() => GuestSamples.For(HttpContext).Sample();
}
