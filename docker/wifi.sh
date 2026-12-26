#!/bin/bash
# Liga ou desliga o acesso ao Hortiva pelo Wi-Fi de casa (docs/wifi.md).
#   bash docker/wifi.sh ligar [IP]     sem o IP, usa o endereço atual do computador na rede
#   bash docker/wifi.sh desligar
set -euo pipefail
cd "$(dirname "$0")/.."
certificados=docker/wifi/certificados

[ -f .env ] || { echo "Crie antes o .env, com bash docker/preparar-env.sh."; exit 1; }

# Tira as linhas deste script do .env e deixa o resto como está.
limpar_env() {
    local novo
    novo=$(mktemp .env.XXXXXX)
    grep -vE '^(HORTIVA_WIFI_IP|HORTIVA_WIFI_CERTIFICADO|COMPOSE_PROFILES)=' .env > "$novo" || true
    mv "$novo" .env
}

case "${1:-}" in
ligar)
    ip="${2:-$(ip -4 route get 192.0.2.1 2>/dev/null | sed -nE 's/.* src ([0-9.]+).*/\1/p')}"
    if ! [[ "$ip" =~ ^(10\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01])|192\.168)\.[0-9]{1,3}\.[0-9]{1,3}$ ]]; then
        echo "Endereço de rede doméstica não encontrado (${ip:-nenhum}). Informe o IP: bash docker/wifi.sh ligar 192.168.0.10"
        exit 1
    fi
    # Troca o certificado só se o endereço mudou ou se faltar menos de um mês para vencer: trocar obriga a instalar de novo.
    if [ -f "$certificados/hortiva.crt" ] && openssl x509 -in "$certificados/hortiva.crt" -noout -checkend 2592000 > /dev/null \
        && [[ "$(openssl x509 -in "$certificados/hortiva.crt" -noout -checkip "$ip" || true)" == *"does match"* ]]; then
        echo "O certificado atual continua valendo."
    else
        bash docker/wifi/criar-certificado.sh "$ip" "$certificados"
        echo "Certificado novo: instale nos aparelhos, mesmo que já tenham o antigo."
    fi
    impressao=$(openssl x509 -in "$certificados/publico/hortiva.crt" -noout -fingerprint -sha256 | cut -d= -f2)
    limpar_env
    printf 'HORTIVA_WIFI_IP=%s\nHORTIVA_WIFI_CERTIFICADO=%s\nCOMPOSE_PROFILES=wifi\n' "$ip" "$impressao" >> .env
    echo
    echo "Pronto. Suba com: docker compose up -d --build"
    echo "No celular ou no tablet, no mesmo Wi-Fi, abra: http://$ip:4212"
    echo "Depois de instalar, confira nos detalhes do certificado a impressão digital SHA-256:"
    echo "$impressao"
    ;;
desligar)
    docker compose --profile wifi rm --stop --force wifi
    limpar_env
    echo "O acesso pelo Wi-Fi foi desligado. O Hortiva continua em http://localhost:4210."
    ;;
*)
    echo "Uso: bash docker/wifi.sh ligar [IP]  ou  bash docker/wifi.sh desligar"
    exit 1
    ;;
esac
