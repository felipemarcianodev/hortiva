---
name: gravar-no-projeto
description: Acrescenta ou corrige peças direto no projeto do dono, no banco local do Hortiva, com cópia antes, trava de versão, histórico e registro no caderno. Use só quando o dono pedir para pôr algo no projeto dele ("joga isso no meu projeto", "cadastra lá", "corrige o meu projeto").
---

# Gravar no projeto do dono

O MCP não mexe na montagem de propósito (ADR-008). Este caminho existe para quando **o dono pede**, com o projeto dito por
ele. São dados reais: nada daqui vai para o repositório, nem em teste, exemplo ou commit.

## Regras

- **Só acrescentar.** Mudar ou tirar peça existente exige pedido claro para aquela peça.
- **Docker certo:** rode `docker context show` e confira que o projeto e a versão são os esperados. O Docker
  que vale é o Docker Desktop, `desktop-linux` (skill `verificar-docker`).
- **Cópia antes**, fora do repositório e só para o dono.
- **Trava de versão:** ele pode estar editando agora. Se a versão mudou, nada é gravado: releia, compare e refaça.

## Passos

1. Copie o banco e confira o tamanho do arquivo:
   ```bash
   umask 077; docker exec hortiva-postgres sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' \
     > ~/.local/share/hortiva/antes-de-ASSUNTO-AAAA-MM-DD.dump
   ```
2. Leia o projeto para o scratchpad e guarde `versao` e `seq`.
3. **Monte as peças pelo domínio**, não à mão: um teste temporário do Vitest que chama as funções de `edicao.ts` e
   `calcular`. Confira que os avisos novos são os esperados, que nada existente mudou e que os IDs seguem o `seq`. Apague o teste.
4. Grave numa transação só (`psql -v ON_ERROR_STOP=1`):

```sql
begin;
do $x$ declare v int; begin
  update projetos set
    dados = jsonb_set(jsonb_set(dados, '{objs}', (dados->'objs') || $j$[PEÇAS NOVAS]$j$::jsonb), '{seq}', 'SEQ_NOVO'),
    versao = versao + 1, atualizado_em = now()
  where id = 'ID' and versao = VERSAO_LIDA and (dados->>'seq')::int = SEQ_LIDO
  returning versao into v;
  if v is null then raise exception 'a versão mudou: nada foi gravado'; end if;
  insert into projeto_versoes (id, projeto_id, versao, dados, criado_em)
    select gen_random_uuid(), id, versao, dados, now() from projetos where id = 'ID';
  insert into registros_do_caderno (id, projeto_id, tipo, texto, origem, origem_nome, criado_em)
    values (gen_random_uuid(), 'ID', 1, $t$O que entrou. Nada foi apagado.$t$, 2, 'Claude', now());
end $x$;
commit;
```

5. Releia e compare: as peças de antes estão iguais e o total é o esperado.
6. Diga ao dono o que entrou, onde está a cópia e que a versão anterior está no histórico do projeto. Com o app aberto, ele
   precisa recarregar; se aparecer conflito, a versão do servidor é a que tem as peças novas.
