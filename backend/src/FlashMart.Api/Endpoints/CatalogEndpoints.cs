using FlashMart.Api.Filters;
using FlashMart.Api.Security;
using FlashMart.Application.Common;
using FlashMart.Application.Features.Catalog;

namespace FlashMart.Api.Endpoints;

public static class CatalogEndpoints
{
    public static IEndpointRouteBuilder MapCatalogEndpoints(this IEndpointRouteBuilder app)
    {
        var publicGroup = app.MapGroup("/api/v1/products")
            .WithTags("Catalog (Public)");

        publicGroup.MapGet("/", async (
            [AsParameters] ProductListQuery query,
            ICatalogService catalogService,
            CancellationToken ct) =>
        {
            var result = await catalogService.GetProductsAsync(query, ct);
            return Results.Ok(result);
        })
        .WithName("ListProducts")
        .Produces<PagedResult<ProductSummaryDto>>(StatusCodes.Status200OK);

        publicGroup.MapGet("/{slug}", async (
            string slug,
            HttpContext httpContext,
            ICatalogService catalogService,
            CancellationToken ct) =>
        {
            var result = await catalogService.GetProductBySlugAsync(slug, ct);
            httpContext.Response.Headers["X-Cache"] = result.CacheHit ? "HIT" : "MISS";
            return Results.Ok(result.Product);
        })
        .WithName("GetProductBySlug")
        .Produces<ProductDetailDto>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status404NotFound);

        var adminGroup = app.MapGroup("/api/v1/admin")
            .WithTags("Catalog (Admin)")
            .RequireAuthorization(AuthorizationPolicies.Admin);

        adminGroup.MapPost("/products", async (
            CreateProductRequest request,
            ICatalogService catalogService,
            CancellationToken ct) =>
        {
            var created = await catalogService.CreateProductAsync(request, ct);
            return Results.Created($"/api/v1/products/{created.Slug}", created);
        })
        .AddEndpointFilter<ValidationFilter<CreateProductRequest>>()
        .WithName("AdminCreateProduct")
        .Produces<ProductDetailDto>(StatusCodes.Status201Created)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status409Conflict);

        adminGroup.MapPut("/products/{id:guid}", async (
            Guid id,
            UpdateProductRequest request,
            ICatalogService catalogService,
            CancellationToken ct) =>
        {
            var updated = await catalogService.UpdateProductAsync(id, request, ct);
            return Results.Ok(updated);
        })
        .AddEndpointFilter<ValidationFilter<UpdateProductRequest>>()
        .WithName("AdminUpdateProduct")
        .Produces<ProductDetailDto>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status404NotFound);

        adminGroup.MapDelete("/products/{id:guid}", async (
            Guid id,
            ICatalogService catalogService,
            CancellationToken ct) =>
        {
            await catalogService.ArchiveProductAsync(id, ct);
            return Results.NoContent();
        })
        .WithName("AdminArchiveProduct")
        .Produces(StatusCodes.Status204NoContent)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status404NotFound);

        adminGroup.MapPost("/products/{id:guid}/skus", async (
            Guid id,
            CreateSkuRequest request,
            ICatalogService catalogService,
            CancellationToken ct) =>
        {
            var created = await catalogService.CreateSkuAsync(id, request, ct);
            return Results.Created($"/api/v1/admin/skus/{created.Id}", created);
        })
        .AddEndpointFilter<ValidationFilter<CreateSkuRequest>>()
        .WithName("AdminCreateSku")
        .Produces<ProductSkuDto>(StatusCodes.Status201Created)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status404NotFound)
        .ProducesProblem(StatusCodes.Status409Conflict);

        adminGroup.MapPut("/skus/{skuId:guid}", async (
            Guid skuId,
            UpdateSkuRequest request,
            ICatalogService catalogService,
            CancellationToken ct) =>
        {
            var updated = await catalogService.UpdateSkuAsync(skuId, request, ct);
            return Results.Ok(updated);
        })
        .AddEndpointFilter<ValidationFilter<UpdateSkuRequest>>()
        .WithName("AdminUpdateSku")
        .Produces<ProductSkuDto>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status404NotFound)
        .ProducesProblem(StatusCodes.Status409Conflict);

        return app;
    }
}
