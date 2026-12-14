package br.com.evangelista.arvore;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDateTime;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import br.com.evangelista.arvore.modules.acesso.business.Aparelho;
import br.com.evangelista.arvore.modules.acesso.business.LocalizacaoIp;
import br.com.evangelista.arvore.modules.acesso.domain.Acesso;
import br.com.evangelista.arvore.modules.usuario.domain.PerfilUsuario;
import br.com.evangelista.arvore.modules.usuario.domain.StatusUsuario;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;

/** Registro das visitas e a tela de acessos do administrador. */
@QuarkusTest
class AcessosTest {

    static final String CELULAR = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) "
            + "Chrome/130.0.0.0 Mobile Safari/537.36";
    static final String NAVEGADOR_A = "11111111-1111-4111-8111-111111111111";
    static final String NAVEGADOR_B = "22222222-2222-4222-8222-222222222222";

    @BeforeEach
    void preparar() {
        QuarkusTransaction.requiringNew().run(() -> {
            Acesso.deleteAll();
            criarUsuario("acessos-admin", "Administradora Teste", PerfilUsuario.ADMIN);
            criarUsuario("acessos-membro", "Membro Teste", PerfilUsuario.MEMBRO);
        });
    }

    @Test
    void visitanteContaUmaVisitaPorPeriodoDeUso() {
        registrar(NAVEGADOR_A, CELULAR, 204);
        registrar(NAVEGADOR_A, CELULAR, 204);
        assertEquals(1, Acesso.count());

        // 31 minutos parado: a próxima tela já é outra visita
        QuarkusTransaction.requiringNew().run(() -> Acesso.update("ultimaAtividade = ?1", LocalDateTime.now().minusMinutes(31)));
        registrar(NAVEGADOR_A, CELULAR, 204);
        assertEquals(2, Acesso.count());
        assertEquals(1, Acesso.count("paginas", 2));
    }

    @Test
    void guardaOIpDoVisitanteEIgnoraOQueEleInventarNoCabecalho() {
        // O Caddy acrescenta o IP verdadeiro no fim; o que vier antes foi o visitante que mandou
        given().contentType(ContentType.JSON).header("User-Agent", CELULAR).header("X-Forwarded-For", "1.1.1.1, 2001:db8::7")
                .body(Map.of("navegadorId", NAVEGADOR_A)).when().post("/api/acessos").then().statusCode(204);
        assertEquals(1, Acesso.count("ip", "2001:db8::7"));
        // Sem o Caddy na frente, vale a conexão
        registrar(NAVEGADOR_B, CELULAR, 204);
        assertEquals(1, Acesso.count("ip", "127.0.0.1"));
        // Nome no lugar do IP não é aceito (viraria consulta de DNS)
        assertFalse(LocalizacaoIp.ehIp("ab.cd"));
        assertFalse(LocalizacaoIp.ehIp("servidor.exemplo.com"));
    }

    @Test
    void montaOLocal() {
        Acesso a = new Acesso();
        assertNull(a.local());
        a.pais = "Brasil";
        assertEquals("Brasil", a.local());
        a.cidade = "Itapetinga";
        a.estado = "Bahia";
        assertEquals("Itapetinga, Bahia", a.local());
        a.pais = "Portugal";
        assertEquals("Itapetinga, Bahia, Portugal", a.local());
    }

    @Test
    @TestSecurity(user = "acessos-admin")
    void filtraAsVisitas() {
        LocalDateTime hoje = LocalDateTime.now();
        gravarVisita(null, "177.40.89.153", "Itabuna", "Bahia", "Brasil", "Celular", hoje);
        gravarVisita("acessos-membro", "177.40.10.7", "Ilhéus", "Bahia", "Brasil", "Computador", hoje.minusDays(3));
        gravarVisita("acessos-admin", "2001:db8::a7", "Lisboa", "Lisboa", "Portugal", "Celular", hoje.minusDays(10));
        long membro = QuarkusTransaction.requiringNew().call(() -> Usuario.porKeycloakId("acessos-membro").orElseThrow().id);

        conferirFiltro(Map.of(), 3);
        conferirFiltro(Map.of("estado", "Bahia"), 2);
        conferirFiltro(Map.of("cidade", "Ilhéus"), 1);
        conferirFiltro(Map.of("pais", "Portugal"), 1);
        conferirFiltro(Map.of("ip", "177.40."), 2);
        conferirFiltro(Map.of("ip", "DB8::A7"), 1);
        // Caracteres de busca do banco não viram curinga
        conferirFiltro(Map.of("ip", "%"), 0);
        conferirFiltro(Map.of("comLogin", "false"), 1);
        conferirFiltro(Map.of("comLogin", "true"), 2);
        conferirFiltro(Map.of("usuario", String.valueOf(membro)), 1);
        conferirFiltro(Map.of("dispositivo", "Celular", "estado", "Bahia"), 1);
        conferirFiltro(Map.of("de", hoje.minusDays(3).toLocalDate().toString()), 2);
        // O último dia entra inteiro
        conferirFiltro(Map.of("de", hoje.minusDays(5).toLocalDate().toString(), "ate", hoje.minusDays(3).toLocalDate().toString()), 1);

        given().when().get("/api/admin/acessos").then().statusCode(200)
                .body("locais", hasSize(3))
                .body("locais[0].cidade", equalTo("Ilhéus"));
    }

    @Test
    @TestSecurity(user = "acessos-admin")
    void contaPorTipoDeAparelho() {
        LocalDateTime hoje = LocalDateTime.now();
        gravarVisita(null, null, null, null, null, "Celular", hoje);
        gravarVisita(null, null, null, null, null, "Celular", hoje.minusDays(40));
        gravarVisita(null, null, null, null, null, "Computador", hoje);
        given().when().get("/api/admin/acessos").then().statusCode(200)
                .body("porAparelho.dispositivo", equalTo(java.util.List.of("Celular", "Computador", "Tablet")))
                .body("porAparelho.trintaDias", equalTo(java.util.List.of(1, 1, 0)))
                .body("porAparelho.total", equalTo(java.util.List.of(2, 1, 0)));
    }

    private static void conferirFiltro(Map<String, String> filtro, int esperado) {
        given().queryParams(filtro).when().get("/api/admin/acessos/visitas").then().statusCode(200)
                .body("total", equalTo(esperado))
                .body("visitas", hasSize(esperado));
    }

    private static void gravarVisita(String keycloakId, String ip, String cidade, String estado, String pais,
            String dispositivo, LocalDateTime inicio) {
        QuarkusTransaction.requiringNew().run(() -> {
            Acesso a = new Acesso();
            a.navegadorId = NAVEGADOR_B;
            a.usuario = keycloakId == null ? null : Usuario.porKeycloakId(keycloakId).orElseThrow();
            a.inicio = inicio;
            a.ultimaAtividade = inicio;
            a.paginas = 1;
            a.dispositivo = dispositivo;
            a.sistema = "Android";
            a.navegador = "Chrome";
            a.ip = ip;
            a.cidade = cidade;
            a.estado = estado;
            a.pais = pais;
            a.persist();
        });
    }

    @Test
    void naoContaRobosNemCodigoInvalido() {
        registrar(NAVEGADOR_A, "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", 204);
        registrar("qualquer-coisa", CELULAR, 400);
        assertEquals(0, Acesso.count());
    }

    @Test
    @TestSecurity(user = "acessos-admin")
    void administradorVeTotaisEQuemAcessou() {
        // Visita de ontem, sem login, em outro aparelho
        QuarkusTransaction.requiringNew().run(() -> {
            Acesso ontem = new Acesso();
            ontem.navegadorId = NAVEGADOR_B;
            ontem.inicio = LocalDateTime.now().minusDays(1);
            ontem.ultimaAtividade = ontem.inicio;
            ontem.paginas = 3;
            ontem.dispositivo = "Computador";
            ontem.sistema = "Windows";
            ontem.navegador = "Edge";
            ontem.persist();
        });
        registrar(NAVEGADOR_A, CELULAR, 204);
        registrar(NAVEGADOR_A, CELULAR, 204);

        given().when().get("/api/admin/acessos").then().statusCode(200)
                .body("registradoDesde", notNullValue())
                .body("hoje.visitas", equalTo(1))
                .body("seteDias.visitas", equalTo(2))
                .body("total.visitas", equalTo(2))
                .body("total.aparelhos", equalTo(2))
                .body("porDia", hasSize(30))
                .body("porDia[29].visitas", equalTo(1))
                .body("porDia[28].visitas", equalTo(1))
                .body("pessoas[0].nome", equalTo("Administradora Teste"))
                .body("pessoas[0].visitas", equalTo(1))
                .body("pessoas[0].paginas", equalTo(2))
                // Tem conta, mas não voltou desde que o registro começou
                .body("pessoas.find { it.nome == 'Membro Teste' }.visitas", equalTo(0))
                .body("pessoas.find { it.nome == 'Membro Teste' }.ultimoAcesso", nullValue());

        given().when().get("/api/admin/acessos/visitas").then().statusCode(200)
                .body("total", equalTo(2))
                .body("temMais", equalTo(false))
                .body("visitas[0].nome", equalTo("Administradora Teste"))
                .body("visitas[0].dispositivo", equalTo("Celular"))
                .body("visitas[1].nome", nullValue());
    }

    @Test
    @TestSecurity(user = "acessos-membro")
    void visitaFicaComQuemEntrouEOutraPessoaNoMesmoAparelhoEOutraVisita() {
        // Começou como visitante e entrou no meio: a mesma visita passa a ser da pessoa
        gravarVisitaDe(null);
        registrar(NAVEGADOR_A, CELULAR, 204);
        assertEquals(1, Acesso.count());
        assertEquals(1, Acesso.count("usuario.keycloakId", "acessos-membro"));

        QuarkusTransaction.requiringNew().run(() -> Acesso.deleteAll());
        gravarVisitaDe("acessos-admin");
        registrar(NAVEGADOR_A, CELULAR, 204);
        assertEquals(2, Acesso.count());
    }

    @Test
    @TestSecurity(user = "acessos-membro")
    void membroNaoVeOsAcessos() {
        given().when().get("/api/admin/acessos").then().statusCode(403);
        given().when().get("/api/admin/acessos/visitas").then().statusCode(403);
    }

    @Test
    void visitanteNaoVeOsAcessos() {
        given().when().get("/api/admin/acessos").then().statusCode(401);
        given().when().get("/api/admin/acessos/visitas").then().statusCode(401);
    }

    @Test
    void reconheceOAparelho() {
        assertEquals(new Aparelho("Celular", "Android", "Chrome"), Aparelho.de(CELULAR));
        assertEquals(new Aparelho("Celular", "iOS", "Safari"), Aparelho.de(
                "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"));
        assertEquals(new Aparelho("Computador", "Windows", "Edge"), Aparelho.de(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0"));
        assertTrue(Aparelho.ehRobo(null));
    }

    private static void registrar(String navegadorId, String userAgent, int esperado) {
        given().contentType(ContentType.JSON).header("User-Agent", userAgent).body(Map.of("navegadorId", navegadorId))
                .when().post("/api/acessos").then().statusCode(esperado);
    }

    private static void gravarVisitaDe(String keycloakId) {
        QuarkusTransaction.requiringNew().run(() -> {
            Acesso a = new Acesso();
            a.navegadorId = NAVEGADOR_A;
            a.usuario = keycloakId == null ? null : Usuario.porKeycloakId(keycloakId).orElseThrow();
            a.inicio = LocalDateTime.now().minusMinutes(5);
            a.ultimaAtividade = a.inicio;
            a.paginas = 1;
            a.dispositivo = "Celular";
            a.sistema = "Android";
            a.navegador = "Chrome";
            a.persist();
        });
    }

    private static void criarUsuario(String keycloakId, String nome, PerfilUsuario perfil) {
        if (Usuario.porKeycloakId(keycloakId).isPresent()) {
            return;
        }
        Usuario u = new Usuario();
        u.keycloakId = keycloakId;
        u.nomeCompleto = nome;
        u.perfil = perfil;
        u.status = StatusUsuario.APROVADO;
        u.persist();
    }
}
