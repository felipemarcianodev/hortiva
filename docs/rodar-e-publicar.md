# Rodar e publicar o Hortiva em casa

"Publicar", no Hortiva, é atualizar os containers do seu computador. Nada vai para a internet, e enviar o código para o GitHub não muda o que abre no celular nem no computador.

## Duas cópias do site

| Onde você abre | Container | De onde vem o site | O que fazer depois de uma mudança |
|---|---|---|---|
| Computador, `http://localhost:4210` | `hortiva-web` | Lê a pasta `frontend` direto | Nada: atualiza sozinho |
| Celular e tablet, `https://ENDEREÇO:4211` | `hortiva-wifi` | Cópia pronta, feita quando a imagem é construída | `docker compose up -d --build wifi` |

A API, o login e o banco são os mesmos para os dois. Por isso os projetos aparecem iguais, e uma mudança no backend pede só um comando: `docker compose up -d --build api`.

A cópia pronta existe porque o app no celular precisa de HTTPS e funciona sem internet, e isso exige o build de produção.

Depois de publicar, feche e abra o app no celular. Na primeira abertura, ele ainda mostra a cópia que guardou para usar sem internet.

Para conferir tudo de uma vez:

```bash
python3 .claude/skills/verificar-docker/scripts/smoke.py
```

## Um Docker só

No Linux, o Docker do sistema e o Docker Desktop são instalações separadas, com containers, imagens e **bancos de dados** próprios. Desde 27/12/2026, o Hortiva fica só no **Docker Desktop**.

O Docker Desktop precisa estar aberto para o Hortiva funcionar. Para ele abrir junto com o computador, ligue **Settings > General > Start Docker Desktop when you sign in to your computer**.

Com isso, o Hortiva volta sozinho depois de reiniciar o computador, a menos que você o tenha parado com `docker compose stop`.

Se os projetos sumirem ou voltarem a uma versão antiga, veja qual Docker está em uso:

```bash
docker context show                # o certo é desktop-linux
docker context use desktop-linux
```

Nada foi apagado: os dados continuam no Docker em que foram gravados. Os dois não atendem ao mesmo tempo, porque usam as mesmas portas.
