# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Copy build & central package management configs + project files first for optimal layer caching
COPY Directory.Build.props Directory.Packages.props ./
COPY src/FlashMart.Domain/FlashMart.Domain.csproj src/FlashMart.Domain/
COPY src/FlashMart.Application/FlashMart.Application.csproj src/FlashMart.Application/
COPY src/FlashMart.Infrastructure/FlashMart.Infrastructure.csproj src/FlashMart.Infrastructure/
COPY src/FlashMart.Api/FlashMart.Api.csproj src/FlashMart.Api/

RUN dotnet restore src/FlashMart.Api/FlashMart.Api.csproj

# Copy source and publish Release build
COPY src/ src/
RUN dotnet publish src/FlashMart.Api/FlashMart.Api.csproj \
    -c Release \
    -o /app/publish \
    --no-restore \
    /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080 \
    DOTNET_EnableDiagnostics=0

COPY --from=build /app/publish ./

# Run as built-in non-root user (UID 1654)
USER $APP_UID
EXPOSE 8080

ENTRYPOINT ["dotnet", "FlashMart.Api.dll"]
