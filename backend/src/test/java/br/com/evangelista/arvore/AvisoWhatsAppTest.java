package br.com.evangelista.arvore;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Map;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.usuario.domain.PerfilUsuario;
import br.com.evangelista.arvore.modules.usuario.domain.StatusUsuario;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.common.QuarkusTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;

/** O administrador é avisado só do que fica esperando a aprovação dele. */
@QuarkusTest
@QuarkusTestResource(value = WhatsAppFalso.class, restrictToAnnotatedClass = true)
class AvisoWhatsAppTest {

    @BeforeEach
    void preparar() {
        QuarkusTransaction.requiringNew().run(() -> {
            usuario("aviso-admin", PerfilUsuario.ADMIN, StatusUsuario.APROVADO);
            usuario("aviso-membro", PerfilUsuario.MEMBRO, StatusUsuario.APROVADO);
            usuario("aviso-novo", PerfilUsuario.MEMBRO, StatusUsuario.CADASTRO_INCOMPLETO);
        });
        WhatsAppFalso.recebidos().clear();
    }

    @Test
    @TestSecurity(user = "aviso-novo")
    void cadastroNovoAvisaUmaVezSemDadosDaPessoa() throws InterruptedException {
        completarCadastro("Fulana Sigilosa");
        String aviso = esperarAviso();
        assertNotNull(aviso);
        assertTrue(aviso.contains("phone=+5500000000000") && aviso.contains("apikey=chave-de-teste"), aviso);
        assertTrue(aviso.contains("novo cadastro") && aviso.contains("https://site.teste/admin"), aviso);
        assertFalse(aviso.contains("Sigilosa"), aviso);

        // Corrigir os dados enquanto espera não avisa de novo
        completarCadastro("Fulana Corrigida");
        semAviso();
    }

    @Test
    @TestSecurity(user = "aviso-membro")
    void solicitacaoEFotoDeMembroAvisam() throws InterruptedException {
        long pessoa = cadastrarPessoa("Pessoa do Aviso");
        semAviso(); // familiar novo entra direto, não há o que aprovar

        solicitar("EXCLUSAO_PESSOA", Map.of("pessoaId", pessoa, "motivo", "Teste"), 200);
        assertTrue(String.valueOf(esperarAviso()).contains("solicitação de mudança"));

        enviarFoto(pessoa);
        assertTrue(String.valueOf(esperarAviso()).contains("foto nova"));

        // Pedido recusado na validação não é gravado nem avisa
        solicitar("EXCLUSAO_PESSOA", Map.of("pessoaId", 999999, "motivo", "Teste"), 400);
        semAviso();
    }

    @Test
    @TestSecurity(user = "aviso-admin")
    void oQueOAdministradorFazNaoAvisa() throws InterruptedException {
        long pessoa = cadastrarPessoa("Pessoa do Administrador");
        enviarFoto(pessoa);
        semAviso();
    }

    private static String esperarAviso() throws InterruptedException {
        return WhatsAppFalso.recebidos().poll(5, TimeUnit.SECONDS);
    }

    private static void semAviso() throws InterruptedException {
        assertNull(WhatsAppFalso.recebidos().poll(700, TimeUnit.MILLISECONDS));
    }

    private static void completarCadastro(String nome) {
        given().contentType(ContentType.JSON)
                .body(Map.of("nomeCompleto", nome, "dataNascimento", "1990-01-01", "telefone", "(11) 97777-6666"))
                .when().put("/api/me").then().statusCode(200);
    }

    private static long cadastrarPessoa(String nome) {
        solicitar("NOVA_PESSOA", Map.of("pessoa", Map.of("nomeCompleto", nome, "sexo", "MASCULINO")), 200);
        return QuarkusTransaction.requiringNew().call(() -> Pessoa.<Pessoa>find("nomeCompleto", nome).firstResult().id);
    }

    private static void solicitar(String tipo, Map<String, Object> dados, int esperado) {
        given().contentType(ContentType.JSON).body(Map.of("tipo", tipo, "dados", dados))
                .when().post("/api/solicitacoes").then().statusCode(esperado);
    }

    private static void enviarFoto(long pessoa) {
        byte[] png = { (byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0, 0, 0 };
        given().multiPart("arquivo", "foto.png", png, "image/png").multiPart("legenda", "")
                .when().post("/api/pessoas/" + pessoa + "/fotos").then().statusCode(200);
    }

    private static void usuario(String keycloakId, PerfilUsuario perfil, StatusUsuario status) {
        Usuario u = Usuario.porKeycloakId(keycloakId).orElseGet(Usuario::new);
        u.keycloakId = keycloakId;
        u.nomeCompleto = keycloakId;
        u.perfil = perfil;
        u.status = status;
        u.persist();
    }
}
