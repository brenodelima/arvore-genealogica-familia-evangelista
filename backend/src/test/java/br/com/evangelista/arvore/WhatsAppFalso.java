package br.com.evangelista.arvore;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;

import com.sun.net.httpserver.HttpServer;

import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;

/** No lugar do CallMeBot: guarda o que o sistema mandaria, sem enviar nada. */
public class WhatsAppFalso implements QuarkusTestResourceLifecycleManager {

    private HttpServer servidor;

    /** Fila nas propriedades da JVM: o teste roda em outro classloader e não veria um campo estático daqui. */
    @SuppressWarnings("unchecked")
    static BlockingQueue<String> recebidos() {
        return (BlockingQueue<String>) System.getProperties()
                .computeIfAbsent("teste.whatsapp", k -> new LinkedBlockingQueue<String>());
    }

    @Override
    public Map<String, String> start() {
        try {
            servidor = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        servidor.createContext("/", troca -> {
            recebidos().add(URLDecoder.decode(troca.getRequestURI().getRawQuery(), StandardCharsets.UTF_8));
            troca.sendResponseHeaders(200, -1);
            troca.close();
        });
        servidor.start();
        return Map.of(
                "arvore.whatsapp.url", "http://localhost:" + servidor.getAddress().getPort() + "/whatsapp.php",
                "arvore.whatsapp.telefone", "+5500000000000",
                "arvore.whatsapp.chave", "chave-de-teste",
                "arvore.site.url", "https://site.teste");
    }

    @Override
    public void stop() {
        if (servidor != null) {
            servidor.stop(0);
        }
    }
}
