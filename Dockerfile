# Imagem da Árvore da Família Evangelista (gerada na própria VPS: docker compose build).
# 1) compila o site (Angular)  2) compila o servidor (Quarkus)  3) imagem final só com o Java
#
# KEYCLOAK_URL: endereço público do Keycloak (ex.: https://lojabravuz.duckdns.org/auth).
# Vai para o config.json do site, que o navegador lê para abrir a tela de login.

FROM node:22-alpine AS site
ARG KEYCLOAK_URL
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
# install (e não ci): o package-lock foi gerado no Windows e no Linux entram dependências opcionais a mais
RUN --mount=type=cache,target=/root/.npm npm install --no-audit --no-fund
COPY frontend/ ./
RUN test -n "$KEYCLOAK_URL" || (echo "Informe KEYCLOAK_URL (build arg)" && exit 1) \
 && printf '{\n  "keycloakUrl": "%s",\n  "realm": "familia-evangelista",\n  "clientId": "arvore-frontend"\n}\n' "$KEYCLOAK_URL" > public/config.json
# A saída vai para ../backend/src/main/resources/META-INF/resources (angular.json)
RUN npx ng build

FROM maven:3.9-eclipse-temurin-17 AS servidor
WORKDIR /src
COPY backend/pom.xml backend/
COPY backend/src backend/src
COPY --from=site /src/backend/src/main/resources/META-INF/resources backend/src/main/resources/META-INF/resources
# O cache guarda as bibliotecas baixadas entre um build e outro; as tentativas extras cobrem quedas de conexão
RUN --mount=type=cache,target=/root/.m2 \
    mvn -f backend/pom.xml -B -q package -DskipTests \
      -Daether.connector.http.retryHandler.count=5 -Daether.connector.requestTimeout=300000

FROM eclipse-temurin:17-jre
RUN useradd --system --create-home --home-dir /dados arvore
COPY --from=servidor --chown=arvore /src/backend/target/quarkus-app /app
USER arvore
# As fotos ficam em /dados/fotos (volume); o banco é o PostgreSQL do docker-compose
ENV JAVA_OPTS="-Xmx320m -Duser.home=/dados -Dfile.encoding=UTF-8" \
    QUARKUS_HTTP_HOST=0.0.0.0 \
    ARVORE_FOTOS_DIR=/dados/fotos \
    TZ=America/Sao_Paulo
VOLUME /dados
EXPOSE 8080
CMD ["sh", "-c", "exec java $JAVA_OPTS -jar /app/quarkus-run.jar"]
