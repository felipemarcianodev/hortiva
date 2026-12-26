#!/bin/bash
# Restaura uma cópia do backup num banco vazio. Roda dentro da imagem da API; o passo a passo está em docs/backup.md:
#   docker compose run --rm restaurar                      (computador novo, com o banco vazio)
#   docker compose run --rm -e SUFIXO=_teste restaurar     (ensaio: usa bancos separados e não toca nos atuais)
# O que não vier por variável de ambiente é perguntado. Nada é apagado: banco com tabelas é recusado.
set -euo pipefail
umask 077

perguntar() {
    local nome="$1" texto="$2" opcoes="${3:-}" valor
    [ -n "${!nome:-}" ] && return 0
    read -r $opcoes -p "$texto: " valor
    [ -n "$opcoes" ] && echo
    printf -v "$nome" '%s' "$valor"
}

SUFIXO="${SUFIXO:-}"
[[ "$SUFIXO" =~ ^[a-z0-9_]{0,20}$ ]] || { echo "SUFIXO aceita só letras minúsculas, números e sublinhado."; exit 1; }
perguntar BACKUP_ENDERECO "Endereço S3 (como s3.us-west-004.backblazeb2.com)"
perguntar BACKUP_BUCKET "Bucket"
perguntar BACKUP_CHAVE_ID "ID da chave"
perguntar BACKUP_CHAVE "Chave de aplicação" -s
perguntar BACKUP_SENHA "Senha das cópias" -s
[[ "$BACKUP_ENDERECO" == *://* ]] || BACKUP_ENDERECO="https://$BACKUP_ENDERECO"

export RESTIC_REPOSITORY="s3:${BACKUP_ENDERECO%/}/$BACKUP_BUCKET/hortiva" RESTIC_PASSWORD="$BACKUP_SENHA"
export AWS_ACCESS_KEY_ID="$BACKUP_CHAVE_ID" AWS_SECRET_ACCESS_KEY="$BACKUP_CHAVE" HOME=/tmp
regiao=$(sed -nE 's#^https://s3\.([a-z0-9-]+)\.backblazeb2\.com/?$#\1#p' <<< "$BACKUP_ENDERECO")
export AWS_DEFAULT_REGION="${regiao:-us-east-1}"

# Confere os dois bancos antes de baixar qualquer coisa.
for banco in "hortiva$SUFIXO" "keycloak$SUFIXO"; do
    if psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$banco'" | grep -q 1; then
        tabelas=$(psql -d "$banco" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")
        if [ "$tabelas" != "0" ]; then echo "O banco $banco já tem dados. Nada foi alterado."; exit 1; fi
    else
        createdb "$banco"
    fi
done

pasta=$(mktemp -d)
trap 'rm -rf "$pasta"' EXIT
echo "Cópias disponíveis:"
restic snapshots --no-lock --compact
restic restore "${COPIA:-latest}" --no-lock --target "$pasta" --quiet
origem="$pasta/tmp/hortiva-backup"

pg_restore --no-owner --exit-on-error --single-transaction -d "hortiva$SUFIXO" "$origem/hortiva.dump"
if [ -f "$origem/keycloak.dump" ]; then
    pg_restore --no-owner --exit-on-error --single-transaction -d "keycloak$SUFIXO" "$origem/keycloak.dump"
fi
# No ensaio, as chaves atuais ficam como estão.
if [ -z "$SUFIXO" ] && [ -d "$origem/chaves" ]; then find "$origem/chaves" -name "*.xml" -exec cp {} /chaves/ \;; fi

echo "Restaurado: $(psql -d "hortiva$SUFIXO" -tAc 'SELECT count(*) FROM projetos') projeto(s) e $(psql -d "hortiva$SUFIXO" -tAc 'SELECT count(*) FROM registros_do_caderno') registro(s) de caderno."
