# Backup do Hortiva

Uma cópia por dia dos projetos, dos cadernos e do login vai cifrada para o Backblaze B2. A decisão está na ADR-010.

## Guarde fora deste computador

Num gerenciador de senhas ou no papel:

- a **senha das cópias**: sem ela, ninguém abre o backup;
- o endereço S3, o nome do bucket, o ID da chave e a chave de aplicação;
- a sua senha de entrada no Hortiva.

## Preparar o Backblaze

1. Na conta do **B2 Cloud Storage**, crie um bucket **privado**, só do Hortiva, com o **Object Lock** ligado na criação. Depois, defina a retenção padrão, por exemplo de 30 dias em Governance. Nas regras de ciclo de vida, mantenha **todas as versões**: outra opção apagaria, com o tempo, os arquivos ocultados.
2. Crie a chave pela linha de comando, porque o site não cria uma chave sem a permissão de apagar:

   ```bash
   pipx install b2
   b2 account authorize          # com a chave mestra
   b2 key create --bucket NOME-DO-BUCKET hortiva listBuckets,listFiles,readFiles,writeFiles
   b2 account clear
   ```

   O primeiro valor mostrado é o ID da chave, e o segundo é a chave de aplicação, que só aparece uma vez.
3. O endereço S3 aparece nos detalhes do bucket, como `s3.us-west-004.backblazeb2.com`.

## Ligar no Hortiva

1. Em **Configurações > Backup**, preencha o endereço, o bucket, o ID e a chave.
2. Clique em **Gerar senha**, guarde a senha fora do computador e marque a confirmação.
3. Marque **Fazer backup todo dia**, escolha o horário e salve.
4. Clique em **Testar conexão** e depois em **Fazer backup agora**.

O backup funciona com a API rodando no Docker. Com o computador desligado na hora marcada, a cópia sai quando ele voltar. Se três tentativas falharem, chega um e-mail, desde que o servidor de e-mail esteja cadastrado.

## Ensaiar a restauração

Faça uma vez depois do primeiro backup e repita de tempos em tempos. O ensaio usa bancos separados e não toca nos atuais:

```bash
docker compose run --rm -e SUFIXO=_teste restaurar
```

Ele pergunta os dados do Backblaze e a senha das cópias, e no fim diz quantos projetos e registros voltaram. Depois, apague os bancos do ensaio:

```bash
docker compose exec postgres dropdb -U hortiva hortiva_teste
docker compose exec postgres dropdb -U hortiva keycloak_teste
```

## Restaurar num computador novo

1. Instale o Docker, clone o repositório e crie o `.env` com `bash docker/preparar-env.sh`.
2. Prepare a imagem e restaure, **antes** de subir o app:

   ```bash
   docker compose build api
   docker compose run --rm restaurar
   ```

3. Suba tudo com `docker compose up -d --build` e entre com a senha antiga. O login vem da cópia, e a senha do `.env` novo não vale.

O script recusa banco que já tem dados e não apaga nada. Para usar uma cópia mais antiga, acrescente `-e COPIA=ID` com um dos IDs da lista que ele mostra.

- **Computador invadido ou com vírus:** não use a última cópia. Escolha uma de antes do problema e troque a chave no Backblaze.
- **Parou no meio:** se um dos dois bancos voltou e o outro não, apague os dois e tente de novo. Faça isso só no computador novo, onde ainda não há nada seu:

  ```bash
  docker compose exec postgres dropdb -U hortiva hortiva
  docker compose exec postgres dropdb -U hortiva --if-exists keycloak
  ```

## Limites

- O `.env` não entra na cópia. No computador novo, ele é criado de novo.
- A senha do `admin` do Keycloak também vem da cópia: vale a do `.env` antigo.
- As cópias antigas não são apagadas sozinhas. Para limpar, use o restic com uma chave que apague, fora do Hortiva.
