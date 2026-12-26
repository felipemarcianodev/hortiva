# ADR-010: Backup cifrado no Backblaze B2, feito pela API

**Data:** 2026-12-26
**Status:** Aceita
**Contexto:** Não perder os projetos e os cadernos se o computador quebrar

---

## Contexto

Tudo do Hortiva fica num computador só. O meus-cursos já faz backup no Backblaze B2 com o restic, e o dono pediu o mesmo aqui. O computador não fica ligado o tempo todo.

## Decisão

- **O que entra:** o banco dos projetos, o banco do login (os dois com `pg_dump`) e as chaves que cifram as senhas salvas. O `.env` fica de fora.
- **Quem faz:** uma rotina dentro da API, com o `pg_dump` e o restic instalados na imagem dela. O restic tem versão fixa e conferência do arquivo oficial.
- **Cifrado antes de sair:** o restic cifra tudo com uma senha que só o dono tem. O Backblaze guarda só o conteúdo cifrado.
- **Destino próprio:** bucket e chave do Hortiva, separados dos outros projetos, cadastrados em Configurações > Backup.
- **Chave que não apaga:** antes de cada cópia, a API confere no Backblaze as permissões da chave. Só passa a que lista, lê e grava, e só no bucket do backup.
- **Horário:** vale o último horário que já passou. Se o computador estava desligado, a cópia sai na volta. Uma falha tenta de novo depois de uma hora, até três vezes, e então avisa por e-mail.
- **Restauração fora da API**, por um script na mesma imagem, que recusa banco com dados.
- **Sem limpeza automática das cópias antigas.** O restic só envia o que mudou, e o volume é pequeno.

## Consequências

### Positivas

- O teste automatizado faz a cópia pela API e a restaura num banco vazio, com a imagem de verdade. Só o Backblaze é trocado por um S3 local.
- Quem invadir o computador não consegue apagar as cópias com a chave salva.

### Negativas

- Sem a senha das cópias, nada pode ser recuperado. Por isso, a tela só a aceita com a confirmação de que foi guardada fora do computador.
- A imagem da API fica maior e só tem o restic para processadores x86-64.
- O espaço ocupado só cresce. A limpeza é manual, com uma chave que apaga.
