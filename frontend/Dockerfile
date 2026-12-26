# Front do Hortiva com o BUILD DE PRODUÇÃO (a mesma casca que o service worker serve), usado pela stack E2E.
# Contexto de build: frontend/ (ver docker/docker-compose.e2e.yml).
FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NG_CLI_ANALYTICS=false
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY angular.json tsconfig.json tsconfig.app.json ngsw-config.json .postcssrc.json ./
COPY public/ public/
COPY src/ src/
RUN npx ng build --configuration production

FROM node:22-bookworm-slim
WORKDIR /app
# servir-dist.mjs serve o dist com volta ao index.html nas rotas do Angular e leva o /api para a API (API_URL).
COPY --from=build /app/dist/hortiva-web/browser dist/hortiva-web/browser
COPY ferramentas/servir-dist.mjs ferramentas/servir-dist.mjs
ENV API_URL=http://api:8080 HOST=0.0.0.0
USER node
EXPOSE 4310
CMD ["node", "ferramentas/servir-dist.mjs", "4310"]
