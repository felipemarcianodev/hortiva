# Contexto de build: backend/ (ver docker-compose.yml na raiz).
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props ./
COPY src/Hortiva.API/Hortiva.API.csproj src/Hortiva.API/
COPY src/Hortiva.Application/Hortiva.Application.csproj src/Hortiva.Application/
COPY src/Hortiva.Domain/Hortiva.Domain.csproj src/Hortiva.Domain/
COPY src/Hortiva.Infra.Data/Hortiva.Infra.Data.csproj src/Hortiva.Infra.Data/
COPY src/Hortiva.Infra.Ioc/Hortiva.Infra.Ioc.csproj src/Hortiva.Infra.Ioc/
RUN dotnet restore src/Hortiva.API/Hortiva.API.csproj
COPY src/ src/
ARG APP_VERSION=0.0.0
RUN dotnet publish src/Hortiva.API/Hortiva.API.csproj -c Release -o /app --no-restore -p:Version=${APP_VERSION}

FROM mcr.microsoft.com/dotnet/aspnet:10.0
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app .
# Pasta das chaves que cifram a senha do e-mail: o volume montado nela herda o dono.
RUN mkdir -p /chaves && chown app:app /chaves && chmod 700 /chaves
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "Hortiva.API.dll"]
