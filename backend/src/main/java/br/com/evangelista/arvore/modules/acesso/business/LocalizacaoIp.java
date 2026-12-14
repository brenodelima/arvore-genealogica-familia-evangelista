package br.com.evangelista.arvore.modules.acesso.business;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import java.util.zip.GZIPInputStream;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;

import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import com.maxmind.db.Reader;

import io.quarkus.runtime.ShutdownEvent;
import io.quarkus.runtime.StartupEvent;

/**
 * Cidade, estado e país aproximados de um IP, pela base gratuita DB-IP City Lite (sai uma nova por mês).
 * A base fica no próprio servidor: o IP de quem visita não é enviado a ninguém. Sem a base, o local fica vazio.
 */
@ApplicationScoped
public class LocalizacaoIp {

    public record Local(String cidade, String estado, String pais) {
        static final Local DESCONHECIDO = new Local(null, null, null);
    }

    private static final Logger LOG = Logger.getLogger(LocalizacaoIp.class);
    private static final Pattern IPV4 = Pattern.compile("\\d{1,3}(\\.\\d{1,3}){3}");
    private static final Pattern IPV6 = Pattern.compile("[0-9a-fA-F:.]*:[0-9a-fA-F:.]*");
    private static final String PREFIXO = "dbip-city-lite-";

    @ConfigProperty(name = "arvore.geo.baixar")
    boolean baixar;

    @ConfigProperty(name = "arvore.geo.url")
    String url;

    @ConfigProperty(name = "arvore.geo.diretorio")
    String diretorio;

    private final ScheduledExecutorService agenda = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "localizacao-ip");
        t.setDaemon(true);
        return t;
    });

    private volatile Reader base;

    void aoIniciar(@Observes StartupEvent evento) {
        agenda.execute(this::abrirMaisRecente);
        if (baixar) {
            agenda.scheduleWithFixedDelay(this::atualizar, 0, 1, TimeUnit.DAYS);
        }
    }

    void aoParar(@Observes ShutdownEvent evento) {
        agenda.shutdownNow();
    }

    /** Só aceita um IP escrito por extenso: um nome faria o Java consultar o DNS. */
    public static boolean ehIp(String valor) {
        return valor != null && valor.length() <= 45 && (IPV4.matcher(valor).matches() || IPV6.matcher(valor).matches());
    }

    public Local localDe(String ip) {
        Reader atual = base;
        if (atual == null || !ehIp(ip)) {
            return Local.DESCONHECIDO;
        }
        try {
            Map<?, ?> registro = atual.get(InetAddress.getByName(ip), Map.class);
            if (registro == null) {
                return Local.DESCONHECIDO;
            }
            Object estado = registro.get("subdivisions") instanceof List<?> l && !l.isEmpty() ? l.get(0) : null;
            return new Local(nome(registro.get("city"), 150), nome(estado, 100), pais(registro.get("country")));
        } catch (IOException | RuntimeException e) {
            LOG.warnf("Não foi possível descobrir o local de um acesso: %s", e.getClass().getSimpleName());
            return Local.DESCONHECIDO;
        }
    }

    private static String nome(Object lugar, int maximo) {
        if (lugar instanceof Map<?, ?> m && m.get("names") instanceof Map<?, ?> nomes) {
            Object nome = nomes.get("pt-BR") != null ? nomes.get("pt-BR") : nomes.get("en");
            if (nome != null && !nome.toString().isBlank()) {
                String texto = nome.toString().trim();
                return texto.length() <= maximo ? texto : texto.substring(0, maximo);
            }
        }
        return null;
    }

    private static String pais(Object pais) {
        if (pais instanceof Map<?, ?> m && m.get("iso_code") instanceof String codigo && codigo.matches("[A-Z]{2}")) {
            return new Locale("", codigo).getDisplayCountry(new Locale("pt", "BR"));
        }
        return nome(pais, 100);
    }

    // ------------------------------------------------------------------ a base no disco

    private void abrirMaisRecente() {
        try {
            Optional<Path> arquivo = arquivos().stream().findFirst();
            if (arquivo.isPresent()) {
                base = abrir(arquivo.get());
            }
        } catch (IOException | RuntimeException e) {
            LOG.warnf(e, "Base de localização não pôde ser aberta");
        }
    }

    /** Baixa a base do mês, se ainda não tem. No começo do mês ela pode não ter saído: fica com a anterior. */
    private void atualizar() {
        YearMonth mes = YearMonth.now();
        if (Files.exists(arquivoDo(mes)) && base != null) {
            return;
        }
        if (!baixarBase(mes) && base == null) {
            baixarBase(mes.minusMonths(1));
        }
    }

    private boolean baixarBase(YearMonth mes) {
        Path destino = arquivoDo(mes);
        Path temporario = destino.resolveSibling("baixando.tmp");
        try {
            Files.createDirectories(destino.getParent());
            HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20))
                    .followRedirects(HttpClient.Redirect.NORMAL).build();
            HttpResponse<InputStream> resposta = http.send(
                    HttpRequest.newBuilder(URI.create(url.replace("{mes}", mes.toString()))).timeout(Duration.ofMinutes(10)).build(),
                    HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream corpo = resposta.body()) {
                if (resposta.statusCode() != 200) {
                    LOG.warnf("Base de localização de %s não disponível: HTTP %d", mes, resposta.statusCode());
                    return false;
                }
                try (InputStream dados = new GZIPInputStream(corpo)) {
                    Files.copy(dados, temporario, StandardCopyOption.REPLACE_EXISTING);
                }
            }
            Files.move(temporario, destino, StandardCopyOption.REPLACE_EXISTING);
            try {
                base = abrir(destino);
            } catch (IOException | RuntimeException e) {
                // Veio com defeito: continua a anterior e tenta de novo amanhã
                Files.deleteIfExists(destino);
                throw e;
            }
            LOG.infof("Base de localização de %s em uso", mes);
            apagarAntigas(destino);
            return true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        } catch (IOException | RuntimeException e) {
            LOG.warnf("Base de localização de %s não baixada: %s", mes, e.toString());
            return false;
        }
    }

    private void apagarAntigas(Path emUso) throws IOException {
        for (Path antiga : arquivos()) {
            if (!antiga.equals(emUso)) {
                Files.deleteIfExists(antiga);
            }
        }
    }

    /** Lida direto do disco (mapeada), sem ocupar a memória do Java. */
    private static Reader abrir(Path arquivo) throws IOException {
        File f = arquivo.toFile();
        return new Reader(f, Reader.FileMode.MEMORY_MAPPED);
    }

    private Path arquivoDo(YearMonth mes) {
        return Path.of(diretorio).resolve(PREFIXO + mes + ".mmdb");
    }

    /** Da mais nova para a mais antiga. */
    private List<Path> arquivos() throws IOException {
        Path pasta = Path.of(diretorio);
        if (!Files.isDirectory(pasta)) {
            return List.of();
        }
        try (Stream<Path> lista = Files.list(pasta)) {
            return lista.filter(p -> p.getFileName().toString().matches(PREFIXO + "\\d{4}-\\d{2}\\.mmdb"))
                    .sorted(Comparator.reverseOrder()).toList();
        }
    }
}
