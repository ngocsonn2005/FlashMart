using System.Security.Claims;
using FlashMart.Api.Filters;
using FlashMart.Api.Security;
using FlashMart.Application.Features.FlashSales;

namespace FlashMart.Api.Endpoints;

public static class FlashSaleEndpoints
{
    public static IEndpointRouteBuilder MapFlashSaleEndpoints(this IEndpointRouteBuilder app)
    {
        var adminGroup = app.MapGroup("/api/v1/admin/flash-sales")
            .WithTags("Flash Sales (Admin)")
            .RequireAuthorization(AuthorizationPolicies.Admin);

        adminGroup.MapPost("/", async (
            CreateFlashSaleRequest request,
            IFlashSaleService flashSaleService,
            CancellationToken ct) =>
        {
            var created = await flashSaleService.CreateFlashSaleAsync(request, ct);
            return Results.Created($"/api/v1/flash-sales/{created.Id}", created);
        })
        .AddEndpointFilter<ValidationFilter<CreateFlashSaleRequest>>()
        .WithName("AdminCreateFlashSale")
        .Produces<FlashSaleDto>(StatusCodes.Status201Created)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status403Forbidden);

        adminGroup.MapPost("/{id:guid}/warmup", async (
            Guid id,
            WarmupFlashSaleRequest? request,
            IFlashSaleService flashSaleService,
            CancellationToken ct) =>
        {
            var result = await flashSaleService.WarmupFlashSaleAsync(id, request, ct);
            return Results.Ok(result);
        })
        .WithName("AdminWarmupFlashSale")
        .Produces<WarmupFlashSaleResponse>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status404NotFound)
        .ProducesProblem(StatusCodes.Status409Conflict);

        var publicGroup = app.MapGroup("/api/v1/flash-sales")
            .WithTags("Flash Sales");

        publicGroup.MapGet("/active", async (
            IFlashSaleService flashSaleService,
            CancellationToken ct) =>
        {
            var result = await flashSaleService.GetActiveFlashSalesAsync(ct);
            return Results.Ok(result);
        })
        .WithName("GetActiveFlashSales")
        .Produces<ActiveFlashSalesResponse>(StatusCodes.Status200OK);

        publicGroup.MapPost("/{flashSaleId:guid}/items/{itemId:guid}/reserve", async (
            Guid flashSaleId,
            Guid itemId,
            ReserveFlashSaleRequest request,
            HttpContext httpContext,
            ClaimsPrincipal user,
            IFlashSaleService flashSaleService,
            CancellationToken ct) =>
        {
            var headerKey = httpContext.Request.Headers["Idempotency-Key"].FirstOrDefault();
            var result = await flashSaleService.ReserveItemAsync(
                flashSaleId,
                itemId,
                user.GetRequiredUserId(),
                headerKey,
                request,
                ct);

            return Results.Accepted(result.CheckOrderUrl, result);
        })
        .RequireAuthorization(AuthorizationPolicies.Customer)
        .AddEndpointFilter<ValidationFilter<ReserveFlashSaleRequest>>()
        .WithName("ReserveFlashSaleItem")
        .Produces<FlashSaleReservationAcceptedResponse>(StatusCodes.Status202Accepted)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status401Unauthorized)
        .ProducesProblem(StatusCodes.Status404NotFound)
        .ProducesProblem(StatusCodes.Status409Conflict);

        return app;
    }
}
