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

# O restic do backup, com versão fixa e conferência do arquivo oficial. Para trocar, mude a versão e o sha256 (SHA256SUMS da release) juntos.
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS restic
ARG RESTIC_VERSION=0.19.1
ARG RESTIC_SHA256=f415415624dcc452f2a02b8c33641791a8c6d6d3b65bbb3543fcf9a25151585c
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates bzip2 \
    && curl -fsSL -o /tmp/restic.bz2 "https://github.com/restic/restic/releases/download/v${RESTIC_VERSION}/restic_${RESTIC_VERSION}_linux_amd64.bz2" \
    && echo "${RESTIC_SHA256}  /tmp/restic.bz2" | sha256sum -c - \
    && bunzip2 /tmp/restic.bz2 && install -m 0755 /tmp/restic /usr/local/bin/restic

FROM mcr.microsoft.com/dotnet/aspnet:10.0
# O cliente do PostgreSQL (pg_dump e pg_restore) é o do backup, na mesma versão do servidor.
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates postgresql-client-16 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=restic /usr/local/bin/restic /usr/local/bin/restic
COPY --from=build /app .
COPY restaurar.sh .
# Pasta das chaves que cifram a senha do e-mail e as do backup: o volume montado nela herda o dono.
RUN mkdir -p /chaves && chown app:app /chaves && chmod 700 /chaves
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "Hortiva.API.dll"]
