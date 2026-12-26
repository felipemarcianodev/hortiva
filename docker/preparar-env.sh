#!/bin/bash
# Cria o .env na raiz do repositório, com as senhas sorteadas e os dados do seu login, e liga o acesso pelo Wi-Fi de casa.
# Nunca sobrescreve um .env que já existe.
# Uso: bash docker/preparar-env.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -e .env ]; then
    echo "O .env já existe e não foi alterado. Confira se ele tem as variáveis do .env.example."
    exit 1
fi

sortear() { head -c 64 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | cut -c1-20; }
perguntar() {
    local valor
    while true; do
        read -r -p "$1: " valor
        if [ -n "$valor" ] && [[ "$valor" != *[\"\'\\\$]* ]]; then printf '%s' "$valor"; return; fi
        echo "Preencha, sem aspas, barra invertida nem cifrão." >&2
    done
}

usuario=$(perguntar "Usuário para entrar no Hortiva")
email=$(perguntar "E-mail")
nome=$(perguntar "Nome")
sobrenome=$(perguntar "Sobrenome")
senha=$(sortear)

umask 077
cat > .env <<FIM
POSTGRES_PASSWORD=hortiva
HORTIVA_USUARIO="$usuario"
HORTIVA_SENHA=$senha
HORTIVA_EMAIL="$email"
HORTIVA_NOME="$nome"
HORTIVA_SOBRENOME="$sobrenome"
KEYCLOAK_ADMIN_PASSWORD=$(sortear)
FIM
echo "Pronto: o .env foi criado, só para o seu usuário ler. A senha do primeiro acesso está em HORTIVA_SENHA."
echo
bash docker/wifi.sh ligar || echo "O Wi-Fi ficou desligado. O Hortiva funciona neste computador; para ligar depois, veja docs/wifi.md."
