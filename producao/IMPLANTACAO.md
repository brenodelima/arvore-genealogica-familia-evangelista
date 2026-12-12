# Implantação na VPS

A árvore roda na mesma VPS da loja (Bravuz & Libre, em `/opt/bravuz`) e aproveita o que já existe lá:

```
https://www.familiaevangelista.com.br                   -> sistema da árvore (este projeto, em /opt/arvore)
https://familiaevangelista.com.br                       -> redireciona para o www
https://familiaevangelista.duckdns.org                  -> endereço antigo: redireciona para o www
https://lojabravuz.duckdns.org/auth                     -> Keycloak da loja (login), realm "familia-evangelista"
https://lojabravuz.duckdns.org/auth/admin               -> administração dos usuários (loja e família)
```

O Caddy da loja (HTTPS) passa a atender também o endereço da árvore. A árvore tem o próprio banco (PostgreSQL)
e as fotos num volume próprio; nada da loja é misturado.

## 1. Domínio (familiaevangelista.com.br, comprado na Hostinger)

No painel da Hostinger, em **Domínios → familiaevangelista.com.br → DNS / Nameservers**, deixe:

| Tipo | Nome | Aponta para |
|------|------|-------------|
| A    | @    | IP da VPS (o mesmo de `lojabravuz`) |
| A    | www  | IP da VPS |

Apague registros A/AAAA/CNAME antigos de `@` e `www` (a Hostinger cria alguns apontando para a página "estacionada").
Confira antes de seguir (os dois devem responder com o IP da VPS):

```bash
nslookup familiaevangelista.com.br 8.8.8.8
nslookup www.familiaevangelista.com.br 8.8.8.8
```

## 2. Baixar o projeto na VPS

Pelo terminal da Hostinger ou SSH, como root:

```bash
git clone https://github.com/brenodelima/arvore-genealogica-familia-evangelista.git /opt/arvore
```

(Se o repositório for privado, o GitHub pede usuário e um *token* de acesso no lugar da senha.)

## 3. Senhas da árvore (arquivo .env)

```bash
cd /opt/arvore/producao
cp .env.exemplo .env
openssl rand -base64 32     # use como DB_SENHA
nano .env                   # confira DOMINIO e preencha DB_SENHA
```

## 4. Ligar a árvore à loja (Caddy e Keycloak)

Confira antes que a loja não tem um override próprio (o comando não deve listar nada):

```bash
ls /opt/bravuz/infra/docker-compose.override.yml
```

Então:

```bash
cp /opt/arvore/producao/bravuz-override.yml /opt/bravuz/infra/docker-compose.override.yml
echo "DOMINIO_FAMILIA=familiaevangelista.com.br" >> /opt/bravuz/infra/.env          # sem www
echo "DOMINIO_FAMILIA_ANTIGO=familiaevangelista.duckdns.org" >> /opt/bravuz/infra/.env
cd /opt/bravuz/infra
docker compose up -d caddy keycloak
```

> A loja fica sem HTTPS por alguns segundos e sem login por cerca de 1 minuto, enquanto o Caddy e o Keycloak reiniciam.
> Faça num horário de pouco movimento.

## 5. Conferir o realm da família no Keycloak

O Keycloak da loja importa o `realm-familia-evangelista.json` sozinho ao reiniciar no passo 4
(só cria o realm se ele ainda não existir). Confira:

```bash
cd /opt/bravuz/infra
docker compose logs keycloak | grep -i "familia-evangelista"     # deve aparecer "Realm 'familia-evangelista' imported"
```

## 6. Criar o seu usuário administrador da árvore

1. Abra `https://lojabravuz.duckdns.org/auth/admin` e entre com o administrador do Keycloak.
2. No canto superior esquerdo, troque para o realm **familia-evangelista**.
3. **Users → Add user**: *Username* (é com ele que você entra), *Email*, *First name*, *Last name* → **Create**.
4. Aba **Credentials → Set password**: defina a sua senha (desmarque *Temporary* se não quiser trocá-la no primeiro acesso).
5. Aba **Role mapping → Assign role**: filtre por *realm roles*, marque **admin** → **Assign**.

Os outros familiares se cadastram sozinhos pelo "Cadastre-se" da tela de login e aguardam a sua aprovação no sistema.

## 6b. E-mail da recuperação de senha (Brevo, plano gratuito)

O "Esqueceu a senha?" envia e-mail pelo Brevo (até 300 por dia, de graça), com o remetente
`nao-responda@familiaevangelista.com.br`.

1. **Brevo** (app.brevo.com): domínio `familiaevangelista.com.br` autenticado em *Remetentes, domínio, IPs*
   (registros `brevo-code` TXT e `brevo1`/`brevo2._domainkey` CNAME no DNS da Hostinger) e o remetente acima cadastrado.
2. **Brevo → Segurança → IPs autorizados**: o IP da VPS (`189.24.36.9`) precisa estar autorizado, senão o envio
   falha com "525 Unauthorized IP address".
3. **Keycloak** (realm familia-evangelista → *Realm settings → Email*): host `smtp-relay.brevo.com`, porta `587`,
   *StartTLS* marcado, autenticação ligada, usuário = o "login" mostrado em *Brevo → SMTP & API → SMTP*,
   senha = uma **chave SMTP** (começa com `xsmtpsib-`, não confundir com a chave de API `xkeysib-`).
   A tela esconde os campos de usuário e senha depois de recarregar: desligue e ligue *Authentication* para vê-los.

O Brevo desativa a chave SMTP depois de 90 dias sem uso. Para isso não acontecer, a VPS pede todo dia 1º,
às 9h, um "Esqueceu a senha?" para o usuário técnico `teste-email` (sem senha, só recebe esse e-mail):

```bash
cp /opt/arvore/producao/manter-email-ativo.sh /usr/local/bin/ && chmod 755 /usr/local/bin/manter-email-ativo.sh
cat > /etc/cron.d/manter-email-ativo <<'EOF'
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
0 12 1 * * root /usr/local/bin/manter-email-ativo.sh >> /var/log/manter-email-ativo.log 2>&1
EOF
```

O resultado de cada mês fica em `/var/log/manter-email-ativo.log` (linha "OK" ou "ERRO").

## 6c. Aviso no WhatsApp quando houver algo para aprovar (CallMeBot, gratuito)

Cadastro novo, solicitação ou foto de membro manda uma mensagem para o seu WhatsApp. O aviso diz só o tipo
da pendência e leva o link da administração: nomes e dados da família não passam pelo CallMeBot, que é um serviço
de terceiros, sem garantia de entrega. Ele só envia para o número que autorizou.

1. Salve o número do robô nos contatos (confira o atual em <https://www.callmebot.com/blog/free-api-whatsapp-messages/>;
   em dez/2026 era `+34 621 34 34 03`).
2. Mande para ele, pelo WhatsApp: `I allow callmebot to send me messages`. A resposta traz a sua *APIKEY*
   (se não vier em 2 minutos, tente de novo depois de 24 horas).
3. Em `/opt/arvore/producao/.env`, preencha `WHATSAPP_TELEFONE` (ex.: `+5511987654321`) e `WHATSAPP_CHAVE`.
4. Recrie o sistema: `docker compose up -d app`

Para conferir os envios: `docker compose logs app | grep WhatsApp`. Para desligar, deixe a chave vazia.

## 7. Subir a árvore

```bash
cd /opt/arvore/producao
docker compose up -d --build      # a primeira vez demora alguns minutos (compila o site e o servidor)
docker compose logs -f app        # Ctrl+C para sair; espere "Listening on: http://0.0.0.0:8080"
```

Abra `https://<endereço da árvore>`: o Caddy pede o certificado HTTPS na primeira visita (alguns segundos),
depois vem a tela de login da família.

## Atualizar o sistema depois

```bash
cd /opt/arvore && git pull
cd producao && docker compose up -d --build app
```

Se mudou o tema da tela de login (`infra/keycloak-tema`), recrie o Keycloak da loja para ele pegar o visual novo:

```bash
cd /opt/bravuz/infra && docker compose up -d --force-recreate keycloak
```

## Backups

```bash
cd /opt/arvore/producao
docker compose exec -T db pg_dump -U arvore arvore > /root/arvore-banco-$(date +%F).sql
docker compose cp app:/dados/fotos /root/arvore-fotos-$(date +%F)
```

Copie esses arquivos para fora da VPS de vez em quando.

## Desfazer a ligação com a loja

```bash
rm /opt/bravuz/infra/docker-compose.override.yml
cd /opt/bravuz/infra && docker compose up -d caddy keycloak
```
