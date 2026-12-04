#!/bin/sh
# Mantém viva a chave SMTP do Brevo usada pelo login da família.
#
# O Brevo desativa a chave depois de 90 dias seguidos sem uso. Se ninguém pedir
# "Esqueceu a senha?" nesse tempo, a recuperação de senha pararia de funcionar sem aviso.
# Este script pede, pelo próprio login da família, uma recuperação de senha para o
# usuário técnico "teste-email" (sem senha, não entra no sistema). Assim o Keycloak
# envia um e-mail com a mesma chave que está configurada nele, e nenhuma senha
# precisa ficar guardada aqui.
#
# Agendado no cron da VPS (ver IMPLANTACAO.md). Termina com erro se o envio falhar,
# e o resultado fica em /var/log/manter-email-ativo.log.

set -eu

KEYCLOAK="${KEYCLOAK:-https://lojabravuz.duckdns.org/auth}"
REALM="${REALM:-familia-evangelista}"
CLIENTE="${CLIENTE:-arvore-frontend}"
USUARIO="${USUARIO:-teste-email}"
CONTAINER="${CONTAINER:-infra-keycloak-1}"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

agora() { date '+%Y-%m-%d %H:%M:%S'; }

# 1. Abre o formulário "Esqueceu a senha?"
curl -sS -H "Accept-Language: pt-BR" -c "$TMP/c" -b "$TMP/c" -o "$TMP/form.html" \
    "$KEYCLOAK/realms/$REALM/login-actions/reset-credentials?client_id=$CLIENTE"

ACAO=$(grep -o 'action="[^"]*"' "$TMP/form.html" | head -1 | sed 's/^action="//; s/"$//; s/&amp;/\&/g')
if [ -z "$ACAO" ]; then
    echo "$(agora) ERRO: formulário de recuperação de senha não encontrado"
    exit 1
fi

# 2. Pede a recuperação para o usuário técnico
curl -sS -H "Accept-Language: pt-BR" -c "$TMP/c" -b "$TMP/c" -o "$TMP/resposta.html" \
    --data-urlencode "username=$USUARIO" "$ACAO"

# 3. Confere a resposta da tela e o registro do Keycloak
sleep 5
if ! grep -q "receber um e-mail" "$TMP/resposta.html" || docker logs --since 60s "$CONTAINER" 2>&1 | grep -q "Failed to send"; then
    echo "$(agora) ERRO: o Keycloak não conseguiu enviar o e-mail:"
    docker logs --since 60s "$CONTAINER" 2>&1 | grep -E "Caused by|Failed to send" | head -3
    exit 1
fi

echo "$(agora) OK: e-mail de manutenção enviado para o usuário $USUARIO"
