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
