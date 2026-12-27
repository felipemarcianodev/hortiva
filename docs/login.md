# Login do Hortiva

O login é feito por um Keycloak próprio do Hortiva. A decisão está na ADR-009.

## Primeira vez

1. Na raiz do repositório, rode `bash docker/preparar-env.sh`. Ele pergunta o usuário, o e-mail e o nome, sorteia as senhas e cria o `.env`, que não vai para o Git.
2. Suba tudo com `docker compose up -d --build`.
3. Abra http://localhost:4210 e entre com o usuário escolhido e a senha que está em `HORTIVA_SENHA`, no `.env`.
4. Em **Configurações > Sua conta**, troque a senha.

Os projetos que já existiam passam a ser desse usuário.

## No dia a dia

- A sessão dura até 7 dias sem uso e 30 dias no total. Depois disso, o login aparece de novo.
- Se a sessão terminar com o app aberto, uma faixa avisa. O que você mudar fica no aparelho e sobe depois de entrar.
- Sem falar com o login, o app abre com a cópia local de quem entrou por último neste navegador.
- Depois de 5 senhas erradas, o usuário fica bloqueado por um tempo, que chega a 15 minutos.

## Esqueci a senha

O Hortiva não envia e-mail de nova senha. Entre em http://localhost:4210/sso/admin com o usuário `admin` e a senha de `KEYCLOAK_ADMIN_PASSWORD`, escolha o realm **hortiva** e troque a senha em **Usuários > Credenciais**.

## Recriar o Keycloak

Os usuários e as sessões ficam no banco `keycloak`, no mesmo PostgreSQL dos projetos, e o `.env` só vale na criação dele. O banco nasce com o PostgreSQL, na primeira subida (`docker/postgres/init`). Para criar o usuário de novo, com a senha do `.env` e o mesmo ID, recrie o banco:

```bash
docker compose stop keycloak
docker compose exec postgres dropdb -U hortiva keycloak
docker compose exec postgres createdb -U hortiva keycloak
docker compose start keycloak
```

Isso apaga todos os usuários, as sessões e as senhas trocadas: faça um backup antes. Os projetos do usuário do `.env` continuam com o dono certo, porque o ID dele é fixo. Projetos de outros usuários ficam sem dono.

Se o Keycloak não subir e disser que o banco `keycloak` não existe, rode só o `createdb` acima.

## Detalhes técnicos

- Realm `hortiva` em `docker/keycloak/realm-hortiva.json`, client público `hortiva-web` com PKCE e público `hortiva-api`.
- O navegador usa o `/sso` do front, e o Keycloak monta o endereço pelos cabeçalhos `X-Forwarded-*`. A API busca as chaves direto no container (`Login:Servidor`) e confere o emissor público (`Login:Emissor` e, no Wi-Fi, `Login:EmissorDoWifi`).
- A porta 8290, só em `127.0.0.1`, serve à API rodando fora do Docker.
- O token fica na memória da página, vale 15 minutos e é renovado sozinho.
