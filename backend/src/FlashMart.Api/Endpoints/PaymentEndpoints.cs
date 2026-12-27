using System.Security.Claims;
using System.Text;
using FlashMart.Api.Filters;
using FlashMart.Api.Security;
using FlashMart.Application.Features.Payments;

namespace FlashMart.Api.Endpoints;

public static class PaymentEndpoints
{
    public static IEndpointRouteBuilder MapPaymentEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/orders/{id:guid}/payments/intent", async (
            Guid id,
            CreatePaymentIntentRequest? request,
            HttpContext httpContext,
            ClaimsPrincipal user,
            IPaymentService paymentService,
            CancellationToken ct) =>
        {
            var headerKey = httpContext.Request.Headers["Idempotency-Key"].FirstOrDefault();
            var intent = await paymentService.CreatePaymentIntentAsync(
                id,
                user.GetRequiredUserId(),
                user.IsAdmin(),
                headerKey,
                request,
                ct);

            return Results.Ok(intent);
        })
        .RequireAuthorization(AuthorizationPolicies.Customer)
        .AddEndpointFilter<ValidationFilter<CreatePaymentIntentRequest>>()
        .WithTags("Payments")
        .WithName("CreatePaymentIntent")
        .Produces<PaymentIntentResponse>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status404NotFound)
        .ProducesProblem(StatusCodes.Status409Conflict);

        app.MapPost("/api/v1/payments/webhook", async (
            HttpContext httpContext,
            IPaymentService paymentService,
            CancellationToken ct) =>
        {
            using var reader = new StreamReader(httpContext.Request.Body, Encoding.UTF8);
            var rawBody = await reader.ReadToEndAsync(ct);
            var signature = httpContext.Request.Headers["X-Signature"].FirstOrDefault();

            var result = await paymentService.ProcessWebhookAsync(rawBody, signature, ct);
            return Results.Ok(result);
        })
        .AllowAnonymous()
        .WithTags("Payments")
        .WithName("PaymentWebhook")
        .Produces<WebhookProcessResponse>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status401Unauthorized);

        return app;
    }
}
