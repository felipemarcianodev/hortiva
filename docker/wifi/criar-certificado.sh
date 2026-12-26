#!/bin/bash
# Cria o certificado do Hortiva para um endereço da rede. Uso: criar-certificado.sh IP PASTA
# A chave da autoridade é descartada no fim: o certificado instalado nos aparelhos não serve para assinar mais nada.
set -euo pipefail
umask 077
ip="$1" pasta="$2" dias=820   # Os aparelhos da Apple recusam certificado com mais de 825 dias.
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT

curva=(-newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes)
openssl req -x509 "${curva[@]}" -days "$dias" -subj "/CN=Hortiva em casa ($ip)" -keyout "$temp/ca.key" -out "$temp/ca.crt" \
    -addext "basicConstraints=critical,CA:TRUE,pathlen:0" -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
openssl req "${curva[@]}" -subj "/CN=$ip" -keyout "$temp/hortiva.key" -out "$temp/pedido.csr" 2>/dev/null
printf 'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:%s\n' "$ip" > "$temp/ext"
openssl x509 -req -in "$temp/pedido.csr" -CA "$temp/ca.crt" -CAkey "$temp/ca.key" -CAcreateserial -days "$dias" -extfile "$temp/ext" -out "$temp/hortiva.crt" 2>/dev/null

mkdir -p "$pasta/publico"
cp "$temp/hortiva.key" "$temp/hortiva.crt" "$pasta/"
cp "$temp/ca.crt" "$pasta/publico/hortiva.crt"
