using System.Security.Claims;
using FlashMart.Api.Filters;
using FlashMart.Api.Security;
using FlashMart.Application.Common;
using FlashMart.Application.Features.Orders;

namespace FlashMart.Api.Endpoints;

public static class OrderEndpoints
{
    public static IEndpointRouteBuilder MapOrderEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/orders")
            .WithTags("Orders")
            .RequireAuthorization(AuthorizationPolicies.Customer);

        group.MapPost("/", async (
            CreateOrderRequest request,
            HttpContext httpContext,
            ClaimsPrincipal user,
            IOrderService orderService,
            CancellationToken ct) =>
        {
            var userId = user.GetRequiredUserId();
            var headerKey = httpContext.Request.Headers["Idempotency-Key"].FirstOrDefault();

            var result = await orderService.CreateOrderAsync(userId, headerKey, request, ct);

            if (result.IsIdempotentReplay)
            {
                httpContext.Response.Headers["X-Idempotent-Replay"] = "true";
                return Results.Ok(result.Order);
            }

            return Results.Created($"/api/v1/orders/{result.Order.Id}", result.Order);
        })
        .AddEndpointFilter<ValidationFilter<CreateOrderRequest>>()
        .WithName("CreateOrder")
        .Produces<OrderDto>(StatusCodes.Status201Created)
        .Produces<OrderDto>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status401Unauthorized)
        .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapGet("/", async (
            int? page,
            int? pageSize,
            ClaimsPrincipal user,
            IOrderService orderService,
            CancellationToken ct) =>
        {
            var userId = user.GetRequiredUserId();
            var result = await orderService.GetUserOrdersAsync(
                userId,
                page ?? 1,
                pageSize ?? 10,
                ct);
            return Results.Ok(result);
        })
        .WithName("ListMyOrders")
        .Produces<PagedResult<OrderDto>>(StatusCodes.Status200OK);

        group.MapGet("/by-idempotency/{idempotencyKey}", async (
            string idempotencyKey,
            ClaimsPrincipal user,
            IOrderService orderService,
            CancellationToken ct) =>
        {
            var result = await orderService.GetOrderByIdempotencyKeyAsync(
                idempotencyKey,
                user.GetRequiredUserId(),
                ct);
            return Results.Ok(result);
        })
        .WithName("GetOrderByIdempotencyKey")
        .Produces<OrderDto>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/{id:guid}", async (
            Guid id,
            ClaimsPrincipal user,
            IOrderService orderService,
            CancellationToken ct) =>
        {
            var result = await orderService.GetOrderByIdAsync(
                id,
                user.GetRequiredUserId(),
                user.IsAdmin(),
                ct);
            return Results.Ok(result);
        })
        .WithName("GetOrderById")
        .Produces<OrderDto>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:guid}/cancel", async (
            Guid id,
            CancelOrderRequest? request,
            ClaimsPrincipal user,
            IOrderService orderService,
            CancellationToken ct) =>
        {
            var result = await orderService.CancelOrderAsync(
                id,
                user.GetRequiredUserId(),
                user.IsAdmin(),
                request,
                ct);
            return Results.Ok(result);
        })
        .WithName("CancelOrder")
        .Produces<OrderDto>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status404NotFound)
        .ProducesProblem(StatusCodes.Status409Conflict);

        return app;
    }
}
