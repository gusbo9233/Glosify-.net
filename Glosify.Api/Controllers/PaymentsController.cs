using Glosify.Extensions;
using Glosify.Contracts;
using Glosify.Services.Payments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using Stripe;
using Stripe.Checkout;
using Glosify.Localization;

namespace Glosify.Controllers;

[Authorize]
[ApiController]
[Route("api/web/payments")]
public sealed class PaymentsController : ControllerBase
{
    private readonly IStripePaymentService _payments;
    private readonly StripeOptions _stripeOptions;
    private readonly ILogger<PaymentsController> _logger;
    private readonly UiTextStringLocalizer _text = new();

    public PaymentsController(
        IStripePaymentService payments,
        IOptions<StripeOptions> stripeOptions,
        ILogger<PaymentsController> logger)
    {
        _payments = payments;
        _stripeOptions = stripeOptions.Value;
        _logger = logger;
    }

    [HttpGet]
    public ActionResult<CreditCatalog> Index() => new CreditCatalog(_payments.IsEnabled,
        _payments.GetCreditPackages().Select(p => new CreditPackage(p.Key, p.DisplayName,
            StripePriceFormatter.Format(p.UnitAmountMinor, p.Currency), p.Credits)).ToArray());

    [HttpPost("checkout")]
    public async Task<ActionResult<CheckoutLink>> CreateCheckoutSession(
        [FromQuery] string packageKey, CancellationToken cancellationToken)
    {
        if (!_payments.IsEnabled) return NotFound();
        try
        {
            return new CheckoutLink(await _payments.CreateCheckoutSessionAsync(
                User.GetUserId(), User.Identity?.Name, packageKey, cancellationToken));
        }
        catch (ArgumentException)
        {
            return BadRequest(_text["Payments.PackageUnavailable"].Value);
        }
    }

    [HttpGet("success")]
    public async Task<ActionResult<PaymentConfirmation>> Success(
        [FromQuery(Name = "session_id")] string sessionId, CancellationToken cancellationToken)
    {
        if (!_payments.IsEnabled) return NotFound();
        var confirmation = await _payments.ConfirmCheckoutSessionAsync(User.GetUserId(), sessionId, cancellationToken);
        return new PaymentConfirmation(confirmation.IsPaid, confirmation.WasFulfilled);
    }

    [AllowAnonymous]
    [IgnoreAntiforgeryToken]
    [RequestSizeLimit(262_144)]
    [HttpPost("/Payments/Webhook")]
    public async Task<IActionResult> Webhook(CancellationToken cancellationToken)
    {
        if (!_payments.IsEnabled)
        {
            return NotFound();
        }

        var signature = Request.Headers["Stripe-Signature"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(signature))
        {
            return BadRequest();
        }

        using var reader = new StreamReader(Request.Body);
        var payload = await reader.ReadToEndAsync(cancellationToken);
        Event stripeEvent;
        try
        {
            stripeEvent = EventUtility.ConstructEvent(
                payload,
                signature,
                _stripeOptions.WebhookSecret);
        }
        catch (StripeException exception)
        {
            _logger.LogWarning(exception, "Rejected Stripe webhook signature.");
            return BadRequest();
        }

        if (stripeEvent.Type is "refund.created" or "refund.updated"
            && stripeEvent.Data.Object is Stripe.Refund refund)
        {
            var handled = await _payments.HandleRefundAsync(
                stripeEvent.Id ?? $"refund:{refund.Id}",
                refund.Id,
                refund.PaymentIntentId,
                refund.Amount,
                refund.Status ?? string.Empty,
                cancellationToken);
            return handled ? Ok() : StatusCode(StatusCodes.Status500InternalServerError);
        }

        if (stripeEvent.Type is "charge.dispute.created" or "charge.dispute.closed"
            && stripeEvent.Data.Object is Dispute dispute)
        {
            var handled = await _payments.HandleDisputeAsync(
                stripeEvent.Id ?? $"dispute:{dispute.Id}:{dispute.Status}",
                dispute.Id,
                dispute.PaymentIntentId,
                stripeEvent.Type,
                dispute.Status ?? string.Empty,
                cancellationToken);
            return handled ? Ok() : StatusCode(StatusCodes.Status500InternalServerError);
        }

        if (stripeEvent.Type is not ("checkout.session.completed" or "checkout.session.async_payment_succeeded"))
        {
            return Ok();
        }

        if (stripeEvent.Data.Object is not Session session)
        {
            _logger.LogWarning("Stripe webhook {EventId} did not contain a Checkout Session.", stripeEvent.Id);
            return BadRequest();
        }

        var confirmation = await _payments.HandleCompletedCheckoutAsync(
            stripeEvent.Id ?? $"webhook:{session.Id}",
            session.Id,
            session.PaymentStatus ?? string.Empty,
            session.PaymentIntentId,
            session.AmountTotal,
            session.Currency,
            session.Metadata,
            cancellationToken);
        if (string.Equals(session.PaymentStatus, "paid", StringComparison.OrdinalIgnoreCase)
            && !confirmation.IsPaid)
        {
            // Preserve the event for retry when Stripe has confirmed payment but
            // Glosify cannot yet match or fulfill the purchase.
            return StatusCode(StatusCodes.Status500InternalServerError);
        }

        return Ok();
    }
}
