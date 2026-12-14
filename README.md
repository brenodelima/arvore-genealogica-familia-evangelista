# Árvore Genealógica da Família Evangelista

Site para cadastrar e navegar pela árvore da família Evangelista — dos antepassados às próximas gerações.

- **Frontend:** Angular 21 (standalone, signals, sem zone.js)
- **Backend:** Quarkus 3.15 + Java 17, Hibernate/Panache, Flyway
- **Login:** Keycloak (e-mail e senha **ou conta Google**)
- **Banco:** H2 em arquivo no desenvolvimento, PostgreSQL em produção

## O que o sistema faz

| Funcionalidade | Como funciona |
|---|---|
| Login com Keycloak / Google | O site manda para a tela do Keycloak, que tem o botão **Google**. |
| Cadastro obrigatório | No primeiro acesso a pessoa informa **nome completo, data de nascimento e telefone** (e, opcionalmente, como se liga à família). Sem isso não navega. |
| Aprovação de novos usuários | O cadastro fica **aguardando aprovação** até o administrador liberar (e, se quiser, dizer quem o usuário é na árvore). |
| Novo familiar | A partir de qualquer pessoa: *adicionar pai, mãe, filho(a) ou cônjuge/parceiro(a)*. |
| Novo vínculo | Ligar duas pessoas já cadastradas (pai de, mãe de, filho de, relacionamento com). |
| Informações extras | Sugerir correções e complementos (datas, locais, história...) sobre alguém. |
| Aprovação das solicitações | Tudo o que um membro envia vira uma **solicitação**; só entra na árvore quando o administrador aprova. O que o administrador faz entra direto. |
| Fotos | Até **2 fotos por familiar** (JPG, PNG ou WEBP, até 5 MB). Fotos de membros também passam por aprovação. |
| Relacionamentos temporários | Casamento, união estável, namoro, relacionamento eventual ou outro, com início, fim e motivo do fim. |
| Filhos com várias pessoas | Cada filho guarda **seu pai e sua mãe**. Uma pessoa pode ter filhos com quantos parceiros forem necessários e a árvore mostra cada relacionamento com os filhos que gerou — inclusive relacionamentos não cadastrados (deduzidos pelos filhos em comum) e filhos com o outro genitor desconhecido. |
| Aviso no WhatsApp | Cadastro, solicitação ou foto esperando aprovação manda uma mensagem ao administrador (opcional; veja `producao/IMPLANTACAO.md`, 6c). |
| Acessos ao site | Em *Administração → Acessos* o administrador vê quantas visitas o site teve (hoje, 7 dias, 30 dias e total), o uso por celular, computador e tablet, quem entrou com login e as visitas, com filtros por pessoa, país, estado, cidade, IP, aparelho e período. Visitantes sem login aparecem sem nome. De cada visita ficam o IP e o local aproximado (cidade do provedor), pela base [DB-IP City Lite](https://db-ip.com), que o servidor baixa uma vez por mês. |
| Árvore navegável | Antepassados para cima, relacionamentos e descendentes para baixo (1 a 6 gerações). Clicar em alguém recentraliza a árvore. Página de cada pessoa com fotos, pais, irmãos/meio-irmãos e relacionamentos. |

Regras conferidas pelo backend: ninguém vira antepassado de si mesmo (sem ciclos), pai do sexo masculino e mãe do feminino, pai/mãe nascido antes do filho, datas de falecimento e de relacionamento coerentes.

## Estrutura

```
arvore-evangelista/
├── docker-compose.yml          PostgreSQL + Keycloak
├── keycloak/                   realm "familia-evangelista" (importado ao subir o Keycloak)
├── backend/                    Quarkus (API em /api)
│   └── src/main/java/br/com/evangelista/arvore/
│       ├── core/               usuário logado, erros, rotas do site
│       └── modules/            pessoa (e árvore), uniao, foto, solicitacao, usuario
└── frontend/                   Angular (gera o site dentro do backend no "npm run build")
```

## Como rodar no seu computador

Portas usadas: site **4200**, API **8080**, Keycloak **8180**, PostgreSQL **5432**.

### 1. Keycloak (login)

O login usa **o mesmo Keycloak dos projetos Bravuz e Libre**, com um realm próprio, `familia-evangelista`, ao lado do `bravuz`. Ele é o `docker-compose.dev.yml` da pasta vizinha `C:\Workspace-Estudo\gestao-bravuz-libre\infra`:

```powershell
docker compose -f C:\Workspace-Estudo\gestao-bravuz-libre\infra\docker-compose.dev.yml up -d
```

- Console de administração: <http://localhost:8180/auth/admin> (admin / admin). Escolha o realm **familia-evangelista** no seletor do canto superior esquerdo.
- Endereço usado pelo sistema: `http://localhost:8180/auth` (em `frontend/public/config.json` e na variável `KEYCLOAK_URL` do backend).
- O realm (`keycloak/realm-familia-evangelista.json`) e o tema de login (`infra/keycloak-tema/familia-evangelista`) continuam **nesta** pasta: aquele docker-compose os monta daqui. Se a pasta deste projeto mudar de lugar, ajuste os caminhos `../../arvore-evangelista/...` de lá.
- O realm só é importado do arquivo quando o Keycloak é criado do zero. Num Keycloak que já existe, mudanças feitas no console ficam guardadas nele; anote no JSON as que devem valer para uma instalação nova.
- Cuidado: esse Keycloak de desenvolvimento guarda os dados dentro do próprio container. Um `docker compose ... up --force-recreate` apaga os usuários criados à mão (os do Bravuz também). Para só ligar/desligar, use `docker start infra-keycloak-1` / `docker stop infra-keycloak-1`.

`docker compose up -d` nesta pasta agora sobe só o PostgreSQL (usado em produção).

Usuário criado pelo realm. **O login é pelo nome de usuário**, não pelo e-mail:

| Usuário | Senha | Perfil |
|---|---|---|
| `admin` | `abc123` | administrador |

Novos familiares entram pelo "Cadastre-se" da tela de login (escolhem um nome de usuário) ou com o Google, e aguardam a aprovação do administrador.

**Troque essas senhas antes de publicar.**

### 2. Backend

```powershell
cd backend
mvn quarkus:dev
```

No desenvolvimento usa H2 em `~/ArvoreEvangelista/dados-dev` (nada para instalar) e grava as fotos em `~/ArvoreEvangelista/fotos-dev`.
Swagger: <http://localhost:8080/q/swagger-ui>.

### 3. Frontend

```powershell
cd frontend
npm install
npm start
```

Abra <http://localhost:4200>.

## Login com Google

1. No [Google Cloud Console](https://console.cloud.google.com/apis/credentials) crie uma credencial **ID do cliente OAuth** do tipo *Aplicativo da Web*.
2. Em **URIs de redirecionamento autorizados** coloque:
   `http://localhost:8180/auth/realms/familia-evangelista/broker/google/endpoint`
   (em produção, troque `http://localhost:8180/auth` pelo endereço público do Keycloak).
3. Informe o ID e a chave secreta ao Keycloak, de um destes jeitos:
   - Console do Keycloak → realm *familia-evangelista* → **Identity providers** → **google** → cole *Client ID* e *Client Secret*.

Quem entra pelo Google cai no mesmo fluxo: completa nome completo, nascimento e telefone e aguarda aprovação.

## Quem é o administrador

É administrador quem:

- tem o papel **`admin`** no realm do Keycloak (*Realm roles* → admin → *Assign role*), **ou**
- usa um e-mail listado na variável `ARVORE_ADMIN_EMAILS` (separados por vírgula). Padrão: `admin@arvore.local`.

Para você ser o administrador entrando com o seu Gmail, rode o backend com:

```powershell
$env:ARVORE_ADMIN_EMAILS="seu.email@gmail.com"; mvn quarkus:dev
```

## Primeiros passos na árvore

1. Entre como administrador e complete seus dados.
2. Na tela inicial, **Cadastrar o primeiro familiar** (de preferência o antepassado mais antigo conhecido).
3. A partir dele use **+ Adicionar familiar**: pai, mãe, cônjuges/parceiros(as) e filhos. Para um filho, escolha com qual parceiro(a) ele foi gerado.
4. Em **Administração**, aprove os novos usuários (e diga quem eles são na árvore), as solicitações e as fotos.

## Visual

- Paleta azul-marinho, dourado e creme; títulos em **Playfair Display** (pacote `@fontsource/playfair-display`, sem depender do Google Fonts).
- Cores e estilos gerais em `frontend/src/styles.css` (variáveis `--marinho`, `--ouro`, `--ouro-gradiente`, `--creme`).
- Menu lateral e barra superior em `frontend/src/app/app.ts`; página inicial em `frontend/src/app/paginas/inicio.ts`.
- O logo é a árvore com raízes em dourado: `frontend/public/logo-arvore.png` (fundo transparente), exibida pelo componente em `frontend/src/app/componentes/ilustracoes.ts`.
- A foto de fundo da capa e do menu é Campo Preto, em Arneiroz (CE), a origem da família: `frontend/public/campo-preto.jpg` (e `campo-preto-pequena.jpg`, versão menor para o menu). Para trocar, substitua esses arquivos mantendo os nomes.
- Ícones de traço fino em `frontend/src/app/componentes/icone.ts`.
- No celular (até 980 px) o menu vira uma gaveta aberta pelo botão ☰.

### Tela de login (tema do Keycloak)

A tela de login é um tema próprio do Keycloak, `familia-evangelista`, em `infra/keycloak-tema/familia-evangelista/login/`:

- `resources/css/familia.css`: todo o visual. No computador, a foto de Campo Preto fica à esquerda e o cartão creme à direita, sobre o azul-marinho com curvas douradas. No celular (até 1000 px), a foto escurecida vira o fundo.
- `resources/img/`: `campo-preto.jpg` e `logo-arvore.png`, cópias das imagens do frontend. Se trocar no frontend, copie para cá também.
- `resources/fonts/`: Playfair Display, servida pelo próprio Keycloak.
- `messages/messages_pt_BR.properties`: os textos ("Bem-vindo(a) de volta", "Entrar", "Cadastre-se"…).
- O nome "Família Evangelista" e o lema vêm do campo **HTML Display name** do realm (em `keycloak/realm-familia-evangelista.json`, `displayNameHtml`).

O `docker-compose.dev.yml` do projeto Bravuz/Libre monta essa pasta no Keycloak, e o realm usa `"loginTheme": "familia-evangelista"`. Para ver uma mudança no CSS, basta recarregar a tela de login com Ctrl+F5: em `start-dev` o Keycloak não guarda o tema em cache. Arquivos novos (imagem, fonte) ou mudanças no `theme.properties` pedem reinício do Keycloak: `docker restart infra-keycloak-1`.

## Produção

```powershell
cd frontend; npm run build          # gera o site em backend/src/main/resources/META-INF/resources
cd ..\backend; mvn package
java -jar target/quarkus-app/quarkus-run.jar
```

Variáveis de ambiente:

| Variável | Padrão |
|---|---|
| `DB_URL` / `DB_USER` / `DB_PASSWORD` | `jdbc:postgresql://localhost:5432/arvore` / `arvore` / `arvore` |
| `KEYCLOAK_URL` | `http://localhost:8180/auth` |
| `ARVORE_ADMIN_EMAILS` | `admin@arvore.local` |
| `ARVORE_FOTOS_DIR` | `~/ArvoreEvangelista/fotos` |

Ajuste também:
- `frontend/public/config.json` → `keycloakUrl` público;
- no Keycloak, cliente **arvore-frontend** → *Valid redirect URIs*, *Web origins* e *Post logout redirect URIs* com o endereço do site;
- use HTTPS e troque as senhas de teste.

## API (resumo)

| Método | Caminho | Quem |
|---|---|---|
| GET/PUT | `/api/me` | qualquer logado (completar cadastro) |
| GET | `/api/painel` (página inicial) · `/api/linha-do-tempo?ordem=antigos\|recentes` · `/api/memorias?limite=` | aprovados |
| GET | `/api/pessoas?busca=&limite=` · `/api/pessoas/inicial` · `/api/pessoas/{id}` · `/api/pessoas/{id}/arvore?acima=&abaixo=` | aprovados |
| PUT/DELETE | `/api/pessoas/{id}` | administrador |
| GET/POST | `/api/pessoas/{id}/fotos` | aprovados (membro: pendente) |
| GET | `/api/fotos/{id}/arquivo` | aprovados |
| POST/DELETE | `/api/fotos/{id}/aprovar` · `/api/fotos/{id}` | administrador (membro remove a própria pendente) |
| POST | `/api/solicitacoes` (tipos `NOVA_PESSOA`, `ALTERACAO_PESSOA`, `NOVO_VINCULO`) · GET `/api/solicitacoes/minhas` | aprovados |
| GET/POST | `/api/admin/usuarios`, `/api/admin/solicitacoes`, `.../{id}/aprovar`, `.../{id}/rejeitar`, `/api/admin/pendencias` | administrador |
| GET/PUT/DELETE | `/api/unioes/{id}` | administrador |

## Testes

```powershell
cd backend
mvn test
```

O teste `FluxoArvoreTest` cobre: cadastro obrigatório, aprovação, um pai com filhos de quatro relacionamentos diferentes
(casamento, relacionamento eventual, relacionamento não cadastrado e mãe desconhecida), meio-irmãos, solicitação que só
muda a árvore depois de aprovada, bloqueio de ciclos e o limite de 2 fotos.
