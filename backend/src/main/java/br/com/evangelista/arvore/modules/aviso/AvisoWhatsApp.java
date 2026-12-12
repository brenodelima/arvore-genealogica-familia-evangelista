package br.com.evangelista.arvore.modules.aviso;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Optional;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.enterprise.event.TransactionPhase;

import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Avisa o administrador no WhatsApp quando surge algo para aprovar, pelo CallMeBot (gratuito, só envia
 * para o próprio número que autorizou). Sem telefone ou chave configurados, fica desligado.
 * O envio é em segundo plano, depois de gravar: se falhar, quem usa o site não percebe.
 */
@ApplicationScoped
public class AvisoWhatsApp {

    private static final Logger LOG = Logger.getLogger(AvisoWhatsApp.class);

    @ConfigProperty(name = "arvore.whatsapp.url")
    String url;

    @ConfigProperty(name = "arvore.whatsapp.telefone")
    Optional<String> telefone;

    @ConfigProperty(name = "arvore.whatsapp.chave")
    Optional<String> chave;

    @ConfigProperty(name = "arvore.site.url")
    String site;

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    void aoCriarPendencia(@Observes(during = TransactionPhase.AFTER_SUCCESS) PendenciaCriada pendencia) {
        if (telefone.isEmpty() || chave.isEmpty()) {
            return;
        }
        try {
            String mensagem = "*Árvore da Família Evangelista*\n" + pendencia.texto + "\n" + site + "/admin";
            HttpRequest pedido = HttpRequest.newBuilder(URI.create(url
                    + "?phone=" + codificar(telefone.get())
                    + "&text=" + codificar(mensagem)
                    + "&apikey=" + codificar(chave.get())))
                    .timeout(Duration.ofSeconds(30)).build();
            // Nos registros nunca entra o endereço chamado, que leva o telefone e a chave
            http.sendAsync(pedido, HttpResponse.BodyHandlers.discarding()).whenComplete((resposta, erro) -> {
                if (erro != null) {
                    LOG.warnf("Aviso por WhatsApp (%s) não enviado: %s", pendencia, erro.getClass().getSimpleName());
                } else if (resposta.statusCode() != 200) {
                    LOG.warnf("Aviso por WhatsApp (%s) recusado pelo serviço: HTTP %d", pendencia, resposta.statusCode());
                } else {
                    LOG.infof("Aviso por WhatsApp (%s) entregue ao serviço", pendencia);
                }
            });
        } catch (RuntimeException e) {
            LOG.warnf("Aviso por WhatsApp (%s) não enviado: %s", pendencia, e.getClass().getSimpleName());
        }
    }

    private static String codificar(String valor) {
        return URLEncoder.encode(valor.trim(), StandardCharsets.UTF_8);
    }
}
