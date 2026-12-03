package br.com.evangelista.arvore.core.web;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;

import io.vertx.ext.web.Router;

/**
 * O site Angular usa rotas como /pessoa/12. Quando o navegador abre um desses endereços
 * direto no servidor (F5, link compartilhado), devolve o index.html para o Angular assumir.
 * Ficam de fora a API (/api), as ferramentas do Quarkus (/q) e arquivos (com ponto no nome).
 */
@ApplicationScoped
public class RotasDoSite {

    void registrar(@Observes Router router) {
        router.getWithRegex("^/(?!api(/|$)|q(/|$))[^.]+$")
                .handler(rc -> rc.reroute("/index.html"));
    }
}
