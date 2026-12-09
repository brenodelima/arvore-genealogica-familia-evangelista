package br.com.evangelista.arvore;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;

import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;

/**
 * Fluxo completo: cadastro obrigatório, aprovação, um pai com filhos de parceiras diferentes,
 * familiar novo de membro que entra direto, alteração/vínculo/exclusão de membro que só muda a árvore
 * depois de aprovada e bloqueio de ciclos.
 */
@QuarkusTest
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class FluxoArvoreTest {

    static long joao;
    static long maria;
    static long ana;
    static long membroId;
    static long pedro;
    static long solicitacaoExclusao;
    static long duplicado;
    static long solicitacaoCiclo;

    @Test
    @Order(1)
    @TestSecurity(user = "admin", roles = "admin")
    void administradorCompletaCadastroEFicaAprovado() {
        given().when().get("/api/me").then().statusCode(200)
                .body("status", equalTo("CADASTRO_INCOMPLETO"))
                .body("admin", equalTo(true));

        given().contentType(ContentType.JSON)
                .body(Map.of("nomeCompleto", "Admin Evangelista", "dataNascimento", "1980-01-01", "telefone", "(11) 98888-7777"))
                .when().put("/api/me").then().statusCode(200)
                .body("status", equalTo("APROVADO"));
    }

    @Test
    @Order(2)
    @TestSecurity(user = "admin", roles = "admin")
    void paiComFilhosDeParceirasDiferentes() {
        joao = novaPessoa(pessoa("João Evangelista", "MASCULINO", "1940-05-10"), null);
        maria = novaPessoa(pessoa("Maria Souza", "FEMININO", "1945-02-01"),
                relacao("PARCEIRO_DE", joao, null, "CASAMENTO"));
        ana = novaPessoa(pessoa("Ana Lima", "FEMININO", "1950-07-07"),
                relacao("PARCEIRO_DE", joao, null, "RELACIONAMENTO_EVENTUAL"));
        pedro = novaPessoa(pessoa("Pedro Evangelista", "MASCULINO", "1966-03-03"), relacao("FILHO_DE", joao, maria, null));
        novaPessoa(pessoa("Lucas Lima Evangelista", "MASCULINO", "1972-09-09"), relacao("FILHO_DE", joao, ana, null));
        novaPessoa(pessoa("Carla Evangelista", "FEMININO", "1975-01-01"), relacao("FILHO_DE", joao, null, null));
        // Filho de João com uma mulher sem relacionamento cadastrado: aparece pelo filho
        long rosa = novaPessoa(pessoa("Rosa Alves", "FEMININO", "1948-01-01"), null);
        novaPessoa(pessoa("Paulo Alves Evangelista", "MASCULINO", "1970-01-01"), relacao("FILHO_DE", rosa, joao, null));

        given().when().get("/api/pessoas/" + joao + "/arvore?acima=2&abaixo=2").then().statusCode(200)
                .body("unioes", hasSize(4))
                .body("unioes[0].parceiro.nomeCompleto", equalTo("Maria Souza"))
                .body("unioes[0].tipo", equalTo("CASAMENTO"))
                .body("unioes[0].filhos[0].pessoa.nomeCompleto", equalTo("Pedro Evangelista"))
                .body("unioes[1].parceiro.nomeCompleto", equalTo("Ana Lima"))
                .body("unioes[1].filhos[0].pessoa.nomeCompleto", equalTo("Lucas Lima Evangelista"))
                .body("unioes[2].parceiro.nomeCompleto", equalTo("Rosa Alves"))
                .body("unioes[2].uniaoId", nullValue())
                .body("unioes[3].parceiro", nullValue())
                .body("unioes[3].filhos[0].pessoa.nomeCompleto", equalTo("Carla Evangelista"));

        // Pedro e Lucas são meio-irmãos
        given().when().get("/api/pessoas/" + pedro).then().statusCode(200)
                .body("irmaos.find { it.pessoa.nomeCompleto == 'Lucas Lima Evangelista' }.meioIrmao", equalTo(true));
    }

    @Test
    @Order(3)
    @TestSecurity(user = "membro")
    void membroPrecisaCompletarCadastroESerAprovado() {
        // Ver a árvore é aberto a todos; pedir alterações exige cadastro aprovado
        given().when().get("/api/pessoas").then().statusCode(200);

        given().contentType(ContentType.JSON)
                .body(Map.of("nomeCompleto", "Fulano", "dataNascimento", "1990-01-01", "telefone", "123"))
                .when().put("/api/me").then().statusCode(400);

        membroId = given().contentType(ContentType.JSON)
                .body(Map.of("nomeCompleto", "Fulano Evangelista", "dataNascimento", "1990-01-01",
                        "telefone", "(11) 97777-6666", "parentescoInformado", "Neto do João"))
                .when().put("/api/me").then().statusCode(200)
                .body("status", equalTo("AGUARDANDO_APROVACAO"))
                .extract().jsonPath().getLong("id");

        // Enquanto não é aprovado, vê a árvore como visitante, mas não pede alterações
        given().when().get("/api/pessoas").then().statusCode(200);
        given().contentType(ContentType.JSON)
                .body(Map.of("tipo", "NOVA_PESSOA", "dados", Map.of("pessoa", pessoa("Teste", "MASCULINO", null))))
                .when().post("/api/solicitacoes").then().statusCode(403);
    }

    @Test
    @Order(4)
    @TestSecurity(user = "admin", roles = "admin")
    void administradorAprovaMembro() {
        given().when().get("/api/admin/pendencias").then().statusCode(200).body("usuarios", equalTo(1));
        given().contentType(ContentType.JSON).body(Map.of("pessoaId", pedro))
                .when().post("/api/admin/usuarios/" + membroId + "/aprovar").then().statusCode(200)
                .body("status", equalTo("APROVADO"))
                .body("pessoaNome", equalTo("Pedro Evangelista"));
    }

    @Test
    @Order(5)
    @TestSecurity(user = "membro")
    void membroCadastraDiretoMasAlteracaoVinculoEExclusaoFicamPendentes() {
        // Familiar novo de membro aprovado entra direto na árvore
        solicitar("NOVA_PESSOA", Map.of(
                "pessoa", pessoa("Antônio Evangelista", null, "1910-01-01"),
                "relacao", relacao("PAI_DE", joao, null, null)))
                .body("status", equalTo("APROVADA"))
                .body("resumo", containsString("pai de João Evangelista"))
                .body("analisadoPor", nullValue());
        given().when().get("/api/pessoas/" + joao).then().statusCode(200)
                .body("pai.nomeCompleto", equalTo("Antônio Evangelista"))
                .body("pai.sexo", equalTo("MASCULINO"));
        duplicado = novaPessoa(pessoa("Fulano Duplicado", "MASCULINO", null), relacao("FILHO_DE", joao, null, null));

        // Ciclo: Pedro (filho de João) como pai de João
        solicitacaoCiclo = solicitar("NOVO_VINCULO", Map.of("pessoaId", pedro, "relacao", relacao("PAI_DE", joao, null, null)))
                .body("status", equalTo("PENDENTE"))
                .extract().jsonPath().getLong("id");
        // Alterar quem já está cadastrado espera o administrador
        solicitar("ALTERACAO_PESSOA", Map.of("pessoaId", joao, "pessoa", pessoa("João Evangelista Filho", "MASCULINO", "1940-05-10")))
                .body("status", equalTo("PENDENTE"));
        given().when().get("/api/pessoas/" + joao).then().body("pessoa.nomeCompleto", equalTo("João Evangelista"));

        // Excluir: membro não exclui, só pede
        given().when().delete("/api/pessoas/" + duplicado).then().statusCode(403);
        solicitacaoExclusao = given().contentType(ContentType.JSON)
                .body(Map.of("tipo", "EXCLUSAO_PESSOA", "dados", Map.of("pessoaId", duplicado), "observacao", "Cadastrei duas vezes"))
                .when().post("/api/solicitacoes").then().statusCode(200)
                .body("status", equalTo("PENDENTE"))
                .body("resumo", equalTo("Excluir Fulano Duplicado da árvore"))
                .extract().jsonPath().getLong("id");
        given().when().get("/api/pessoas/" + duplicado).then().statusCode(200);
        // Membro não aprova
        given().contentType(ContentType.JSON).body("{}")
                .when().post("/api/admin/solicitacoes/" + solicitacaoExclusao + "/aprovar").then().statusCode(403);
    }

    @Test
    @Order(6)
    @TestSecurity(user = "admin", roles = "admin")
    void administradorAprovaExclusaoERecusaCiclo() {
        given().contentType(ContentType.JSON).body("{}")
                .when().post("/api/admin/solicitacoes/" + solicitacaoExclusao + "/aprovar").then().statusCode(200)
                .body("status", equalTo("APROVADA"))
                .body("resumo", equalTo("Excluir Fulano Duplicado da árvore"));
        given().when().get("/api/pessoas/" + duplicado).then().statusCode(404);

        // A pedida de ciclo não é aplicada e continua pendente
        given().contentType(ContentType.JSON).body("{}")
                .when().post("/api/admin/solicitacoes/" + solicitacaoCiclo + "/aprovar").then().statusCode(400)
                .body("mensagem", containsString("já tem pai"));
        given().contentType(ContentType.JSON).body(Map.of("resposta", "Pedro é filho do João."))
                .when().post("/api/admin/solicitacoes/" + solicitacaoCiclo + "/rejeitar").then().statusCode(200)
                .body("status", equalTo("REJEITADA"));
    }

    @Test
    @Order(7)
    @TestSecurity(user = "admin", roles = "admin")
    void descendenteNaoPodeVirarPai() {
        long antonio = given().when().get("/api/pessoas/" + joao).then().extract().jsonPath().getLong("pai.id");
        // Pedro (neto de Antônio) como pai do Antônio
        given().contentType(ContentType.JSON)
                .body(Map.of("tipo", "NOVO_VINCULO", "dados", Map.of("pessoaId", pedro, "relacao", relacao("PAI_DE", antonio, null, null))))
                .when().post("/api/solicitacoes").then().statusCode(400)
                .body("mensagem", containsString("descendente"));
    }

    @Test
    @Order(8)
    @TestSecurity(user = "membro")
    void fotoSoAceitaImagemEAteDuas() {
        byte[] png = { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0 };
        given().multiPart("arquivo", "texto.txt", "não sou imagem".getBytes(), "text/plain")
                .when().post("/api/pessoas/" + joao + "/fotos").then().statusCode(400);
        given().multiPart("arquivo", "a.png", png, "image/png")
                .when().post("/api/pessoas/" + joao + "/fotos").then().statusCode(200).body("aprovada", equalTo(false));
        given().multiPart("arquivo", "b.png", png, "image/png")
                .when().post("/api/pessoas/" + joao + "/fotos").then().statusCode(200);
        given().multiPart("arquivo", "c.png", png, "image/png")
                .when().post("/api/pessoas/" + joao + "/fotos").then().statusCode(400)
                .body("mensagem", containsString("no máximo 2"));
    }

    @Test
    @Order(9)
    @TestSecurity(user = "membro")
    void painelDaPaginaInicial() {
        // Antônio → João → Pedro: 3 gerações; Antônio (sem pais, mais antigo) é a raiz
        given().when().get("/api/painel").then().statusCode(200)
                .body("geracoes", equalTo(3))
                .body("raiz.nomeCompleto", equalTo("Antônio Evangelista"))
                .body("novosMembros", hasSize(4))
                .body("novosMembros[0].pessoa.nomeCompleto", equalTo("Antônio Evangelista"))
                .body("novosMembros[0].parentesco", equalTo("Pai na família"))
                .body("linhaDoTempo[0].titulo", equalTo("Nascimento de Carla Evangelista"))
                .body("totalFotos", equalTo(0));
        given().when().get("/api/linha-do-tempo?ordem=antigos").then().statusCode(200)
                .body("[0].titulo", equalTo("Nascimento de Antônio Evangelista"));
    }

    @Test
    @Order(10)
    @TestSecurity(user = "admin", roles = "admin")
    void filhoDeNamoroCriaORelacionamentoDosPais() {
        // Pais que não casaram: o filho informa que foi um namoro, e o relacionamento é criado
        long bia = novaPessoa(pessoa("Bia Rocha", "FEMININO", "1952-04-04"), null);
        novaPessoa(pessoa("Sofia Rocha Evangelista", "FEMININO", "1974-04-04"), relacao("FILHO_DE", joao, bia, "NAMORO"));
        // Segundo filho dos mesmos pais: não duplica o relacionamento
        novaPessoa(pessoa("Davi Rocha Evangelista", "MASCULINO", "1976-06-06"), relacao("FILHO_DE", bia, joao, "NAMORO"));

        given().when().get("/api/pessoas/" + bia + "/arvore?acima=1&abaixo=1").then().statusCode(200)
                .body("unioes", hasSize(1))
                .body("unioes[0].tipo", equalTo("NAMORO"))
                .body("unioes[0].parceiro.nomeCompleto", equalTo("João Evangelista"))
                .body("unioes[0].filhos", hasSize(2));

        // A árvore começa pelo topo da família
        given().when().get("/api/pessoas/raiz").then().statusCode(200)
                .body("nomeCompleto", equalTo("Antônio Evangelista"));

        // Um antepassado sem data de nascimento, acima do Antônio, passa a ser o topo (mais gerações abaixo)
        long antonio = given().when().get("/api/pessoas/" + joao).then().extract().jsonPath().getLong("pai.id");
        novaPessoa(pessoa("Velho Zé Evangelista", "MASCULINO", null), relacao("PAI_DE", antonio, null, null));
        given().when().get("/api/pessoas/raiz").then().statusCode(200)
                .body("nomeCompleto", equalTo("Velho Zé Evangelista"));
    }

    @Test
    @Order(11)
    void visitanteSemLoginSoVisualiza() {
        // pessoas, árvore, início e linha do tempo abertos a todos; telefone não aparece
        given().when().get("/api/pessoas/raiz").then().statusCode(200);
        given().when().get("/api/pessoas/inicial").then().statusCode(200);
        given().when().get("/api/pessoas/" + joao + "/arvore?acima=1&abaixo=1").then().statusCode(200);
        given().when().get("/api/pessoas/" + joao).then().statusCode(200)
                .body("pessoa.nomeCompleto", equalTo("João Evangelista"))
                .body("pessoa.telefone", nullValue());
        given().when().get("/api/painel").then().statusCode(200);
        given().when().get("/api/memorias").then().statusCode(200);
        given().when().get("/api/videos").then().statusCode(200);
        // o resto continua exigindo login
        given().when().get("/api/me").then().statusCode(401);
        given().when().get("/api/admin/pendencias").then().statusCode(401);
        given().contentType(ContentType.JSON).body(Map.of("tipo", "NOVA_PESSOA", "dados", Map.of()))
                .when().post("/api/solicitacoes").then().statusCode(401);
        given().contentType(ContentType.JSON).body(Map.of("link", "bDktE_lXQ1U", "titulo", "x"))
                .when().post("/api/videos").then().statusCode(401);
    }

    @Test
    @Order(12)
    @TestSecurity(user = "admin", roles = "admin")
    void videosDaFamiliaComQuemAparece() {
        long videoId = given().contentType(ContentType.JSON)
                .body(Map.of("link", "https://www.youtube.com/watch?v=bDktE_lXQ1U&t=42s",
                        "titulo", "A fundação do Campo Preto",
                        "descricao", "Tia Noca conta a história.",
                        "pessoaIds", java.util.List.of(joao, maria)))
                .when().post("/api/videos").then().statusCode(200)
                .body("youtubeId", equalTo("bDktE_lXQ1U"))
                .body("pessoas", hasSize(2))
                .extract().jsonPath().getLong("id");

        given().when().get("/api/videos?pessoa=" + maria).then().statusCode(200)
                .body("", hasSize(1)).body("[0].titulo", equalTo("A fundação do Campo Preto"));
        given().when().get("/api/videos?pessoa=" + pedro).then().statusCode(200).body("", hasSize(0));

        // outros formatos de link
        given().contentType(ContentType.JSON)
                .body(Map.of("link", "youtu.be/bDktE_lXQ1U?si=abc", "titulo", "Curto", "pessoaIds", java.util.List.of(pedro)))
                .when().put("/api/videos/" + videoId).then().statusCode(200)
                .body("youtubeId", equalTo("bDktE_lXQ1U")).body("pessoas", hasSize(1));
        given().contentType(ContentType.JSON).body(Map.of("link", "https://vimeo.com/123", "titulo", "Outro site"))
                .when().post("/api/videos").then().statusCode(400)
                .body("mensagem", containsString("YouTube"));

        given().when().delete("/api/videos/" + videoId).then().statusCode(204);
        given().when().get("/api/videos").then().statusCode(200).body("", hasSize(0));
    }

    @Test
    @Order(13)
    void descobrirParentescoSemLogin() {
        given().when().get("/api/parentesco?a=" + joao + "&b=" + pedro).then().statusCode(200)
                .body("a.nomeCompleto", equalTo("João Evangelista"))
                .body("vinculos[0].natureza", equalTo("SANGUE"))
                .body("vinculos[0].titulo", equalTo("Pai"))
                .body("vinculos[0].frase", equalTo("João é pai de Pedro."))
                .body("vinculos[0].caminhoB.nomeCompleto", equalTo(java.util.List.of("Pedro Evangelista", "João Evangelista")));
        given().when().get("/api/parentesco?a=" + maria + "&b=" + joao).then().statusCode(200)
                .body("vinculos[0].natureza", equalTo("CASAMENTO"))
                .body("vinculos[0].titulo", equalTo("Relacionamento"));
        given().when().get("/api/parentesco?a=" + joao + "&b=" + joao).then().statusCode(400);
        given().when().get("/api/parentesco?a=" + joao + "&b=999999").then().statusCode(404);
    }

    @Test
    @Order(14)
    @TestSecurity(user = "admin", roles = "admin")
    void administradorCorrigeVinculosNaHora() {
        long zeca = novaPessoa(pessoa("Zeca Errado", null, "1941-01-01"), null);

        // Pai trocado por engano e depois desfeito; o novo pai ganha o sexo masculino
        corrigir(Map.of("operacao", "TROCAR_PAI", "pessoaId", pedro, "outroId", zeca))
                .body("status", equalTo("APROVADA"))
                .body("resumo", equalTo("Trocar o pai de Pedro Evangelista: João Evangelista → Zeca Errado"));
        given().when().get("/api/pessoas/" + pedro).then()
                .body("pai.nomeCompleto", equalTo("Zeca Errado")).body("pai.sexo", equalTo("MASCULINO"));
        corrigir(Map.of("operacao", "TROCAR_PAI", "pessoaId", pedro, "outroId", joao)).body("status", equalTo("APROVADA"));
        given().contentType(ContentType.JSON)
                .body(Map.of("tipo", "CORRECAO_VINCULO", "dados", Map.of("operacao", "TROCAR_PAI", "pessoaId", pedro, "outroId", joao)))
                .when().post("/api/solicitacoes").then().statusCode(400).body("mensagem", containsString("Nada muda"));
        // As regras do cadastro continuam valendo: Pedro não pode ser pai do próprio pai
        given().contentType(ContentType.JSON)
                .body(Map.of("tipo", "CORRECAO_VINCULO", "dados", Map.of("operacao", "TROCAR_PAI", "pessoaId", joao, "outroId", pedro)))
                .when().post("/api/solicitacoes").then().statusCode(400);

        // Filho tirado da mãe e devolvido
        corrigir(Map.of("operacao", "REMOVER_FILHO", "pessoaId", pedro, "outroId", maria))
                .body("resumo", equalTo("Pedro Evangelista não é filho(a) de Maria Souza"));
        given().when().get("/api/pessoas/" + pedro).then().body("mae", nullValue());
        corrigir(Map.of("operacao", "TROCAR_MAE", "pessoaId", pedro, "outroId", maria))
                .body("resumo", equalTo("Definir Maria Souza como mãe de Pedro Evangelista"));

        // Tipo do relacionamento mudado e removido
        long uniao = given().when().get("/api/pessoas/" + joao + "/arvore?acima=0&abaixo=1").then()
                .extract().jsonPath().getLong("unioes.find { it.parceiro?.nomeCompleto == 'Maria Souza' }.uniaoId");
        corrigir(Map.of("operacao", "MUDAR_TIPO_RELACIONAMENTO", "uniaoId", uniao, "tipoUniao", "NAMORO"))
                .body("resumo", containsString("Maria Souza")).body("resumo", containsString("para namoro"));
        given().when().get("/api/unioes/" + uniao).then().body("tipo", equalTo("NAMORO"));
        corrigir(Map.of("operacao", "MUDAR_TIPO_RELACIONAMENTO", "uniaoId", uniao, "tipoUniao", "CASAMENTO"));

        long tempoUniao = given().contentType(ContentType.JSON)
                .body(Map.of("pessoaAId", zeca, "pessoaBId", ana, "tipo", "NAMORO"))
                .when().post("/api/unioes").then().statusCode(200).extract().jsonPath().getLong("id");
        corrigir(Map.of("operacao", "REMOVER_RELACIONAMENTO", "uniaoId", tempoUniao));
        given().when().get("/api/unioes/" + tempoUniao).then().statusCode(404);
        given().when().delete("/api/pessoas/" + zeca).then().statusCode(204);

        // Foto posta na pessoa errada vai para a certa (e volta)
        long foto = given().when().get("/api/pessoas/" + joao + "/fotos").then().extract().jsonPath().getLong("[0].id");
        corrigir(Map.of("operacao", "MOVER_FOTO", "fotoId", foto, "outroId", pedro))
                .body("status", equalTo("APROVADA"))
                .body("resumo", equalTo("Mover a foto de João Evangelista para Pedro Evangelista"));
        given().when().get("/api/pessoas/" + pedro + "/fotos").then().body("id", hasItem((int) foto));
        given().when().get("/api/pessoas/" + joao + "/fotos").then().body("", hasSize(1));
        given().contentType(ContentType.JSON)
                .body(Map.of("tipo", "CORRECAO_VINCULO", "dados", Map.of("operacao", "MOVER_FOTO", "fotoId", foto, "outroId", pedro)))
                .when().post("/api/solicitacoes").then().statusCode(400).body("mensagem", containsString("já está"));
        corrigir(Map.of("operacao", "MOVER_FOTO", "fotoId", foto, "outroId", joao));
        given().when().get("/api/pessoas/" + joao + "/fotos").then().body("", hasSize(2));
        // João já tem 2 fotos: uma foto do Pedro não cabe nele
        byte[] png = { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0 };
        long doPedro = given().multiPart("arquivo", "p.png", png, "image/png")
                .when().post("/api/pessoas/" + pedro + "/fotos").then().statusCode(200).extract().jsonPath().getLong("id");
        given().contentType(ContentType.JSON)
                .body(Map.of("tipo", "CORRECAO_VINCULO", "dados", Map.of("operacao", "MOVER_FOTO", "fotoId", doPedro, "outroId", joao)))
                .when().post("/api/solicitacoes").then().statusCode(400).body("mensagem", containsString("já tem 2 fotos"));
        given().when().delete("/api/fotos/" + doPedro).then().statusCode(204);
    }

    @Test
    @Order(15)
    @TestSecurity(user = "membro")
    void correcaoDeMembroEsperaOAdministrador() {
        corrigir(Map.of("operacao", "TROCAR_PAI", "pessoaId", pedro))
                .body("status", equalTo("PENDENTE"))
                .body("resumo", equalTo("Remover o pai de Pedro Evangelista (João Evangelista)"));
        given().when().get("/api/pessoas/" + pedro).then().body("pai.nomeCompleto", equalTo("João Evangelista"));
    }

    @Test
    @Order(16)
    @TestSecurity(user = "admin", roles = "admin")
    void buscaIgnoraAcentosEPessoaTemVariosApelidos() {
        Map<String, Object> ze = pessoa("Zé de Nélson", "MASCULINO", "1950-03-03");
        // O mesmo apelido duas vezes é recusado, mesmo com acento ou maiúsculas diferentes
        for (String repetidos : new String[] { "Zezinho, zezinho", "Seu Zé, SEU ZE", "Tião, Zé,  ze " }) {
            ze.put("apelido", repetidos);
            given().contentType(ContentType.JSON)
                    .body(Map.of("tipo", "NOVA_PESSOA", "dados", Map.of("pessoa", ze)))
                    .when().post("/api/solicitacoes").then().statusCode(400)
                    .body("mensagem", containsString("foi informado mais de uma vez"));
        }

        ze.put("apelido", " Zezinho ,  Seu  Zé,, ");
        long id = novaPessoa(ze, null);

        // Vazios e espaços sobrando saem
        given().when().get("/api/pessoas/" + id).then().statusCode(200)
                .body("pessoa.apelido", equalTo("Zezinho, Seu Zé"));

        // Sem acento acha com acento, com acento acha sem acento, e acha também por qualquer apelido
        for (String termo : new String[] { "Ze de nelson", "ZÉ DE NÉLSON", "nélson", "seu ze", "zezinho" }) {
            given().queryParam("busca", termo).when().get("/api/pessoas").then().statusCode(200)
                    .body("id", hasItem((int) id));
        }
    }

    private static io.restassured.response.ValidatableResponse corrigir(Map<String, Object> dados) {
        return solicitar("CORRECAO_VINCULO", dados);
    }

    // ------------------------------------------------------------------ apoio

    private static Map<String, Object> pessoa(String nome, String sexo, String nascimento) {
        Map<String, Object> p = new HashMap<>();
        p.put("nomeCompleto", nome);
        p.put("sexo", sexo);
        p.put("dataNascimento", nascimento);
        return p;
    }

    private static Map<String, Object> relacao(String tipo, long pessoaId, Long outroGenitorId, String tipoUniao) {
        Map<String, Object> r = new HashMap<>();
        r.put("tipo", tipo);
        r.put("pessoaId", pessoaId);
        r.put("outroGenitorId", outroGenitorId);
        r.put("tipoUniao", tipoUniao);
        return r;
    }

    private static long novaPessoa(Map<String, Object> pessoa, Map<String, Object> relacao) {
        Map<String, Object> dados = new HashMap<>();
        dados.put("pessoa", pessoa);
        dados.put("relacao", relacao);
        return solicitar("NOVA_PESSOA", dados)
                .body("status", equalTo("APROVADA"))
                .extract().jsonPath().getLong("pessoaCriadaId");
    }

    private static io.restassured.response.ValidatableResponse solicitar(String tipo, Map<String, Object> dados) {
        return given().contentType(ContentType.JSON)
                .body(Map.of("tipo", tipo, "dados", dados))
                .when().post("/api/solicitacoes")
                .then().statusCode(200);
    }
}
