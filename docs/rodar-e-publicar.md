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

No Linux, o Docker do sistema e o Docker Desktop são instalações separadas. Cada um tem os próprios containers, imagens e **bancos de dados**. Abrir o Docker Desktop faz os comandos `docker` passarem a valer para ele, e o Hortiva pode subir ali com um banco antigo ou vazio.

Sinais de que você está no outro Docker:

- os projetos sumiram ou voltaram a uma versão antiga;
- o celular não abre, ou o login não aceita a senha que você trocou.

Nada foi apagado: os dados continuam no Docker em que foram gravados. Para ver qual está em uso e trocar:

```bash
docker context show
docker context use default         # Docker do sistema
docker context use desktop-linux   # Docker Desktop
```

Os dois não podem atender ao mesmo tempo, porque usam as mesmas portas: pare o Hortiva em um (`docker compose stop`) antes de subir no outro. Antes de escolher, veja em qual banco estão os projetos mais novos. Se houve mudança nos dois, exporte o JSON do que só existe em um deles antes de trocar.
