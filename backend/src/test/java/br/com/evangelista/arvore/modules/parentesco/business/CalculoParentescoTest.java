package br.com.evangelista.arvore.modules.parentesco.business;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import br.com.evangelista.arvore.modules.parentesco.business.CalculoParentesco.Membro;
import br.com.evangelista.arvore.modules.parentesco.business.CalculoParentesco.Natureza;
import br.com.evangelista.arvore.modules.parentesco.business.CalculoParentesco.Par;
import br.com.evangelista.arvore.modules.parentesco.business.CalculoParentesco.Vinculo;
import br.com.evangelista.arvore.modules.pessoa.domain.Sexo;
import br.com.evangelista.arvore.modules.uniao.domain.TipoUniao;

/**
 * Família de teste (M = homem, F = mulher):
 *
 * <pre>
 * Avô João (1) + Avó Maria (2)
 *   ├── Carlos (3, M) + Rita (20, F, de fora)
 *   │     ├── Pedro (5, M)  ─┐ Pedro e Lia são primos e casaram
 *   │     └── Davi (9, M)    │
 *   ├── Ana (4, F) + Jorge (21, M, de fora)
 *   │     └── Lia (6, F)  ───┘
 *   │            └── Pedro + Lia → Kauã (8, M)
 *   └── Zé (7, M)
 *         └── Tom (10, M)
 *               └── Bia (11, F)
 * Carlos também teve Léo (12, M) com Sônia (22, F): meio-irmão de Pedro.
 * </pre>
 */
class CalculoParentescoTest {

    private static final Sexo M = Sexo.MASCULINO;
    private static final Sexo F = Sexo.FEMININO;

    private final List<Membro> membros = new ArrayList<>(List.of(
            new Membro(1, null, null, M, "João"),
            new Membro(2, null, null, F, "Maria"),
            new Membro(3, 1L, 2L, M, "Carlos"),
            new Membro(4, 1L, 2L, F, "Ana"),
            new Membro(7, 1L, 2L, M, "Zé"),
            new Membro(20, null, null, F, "Rita"),
            new Membro(21, null, null, M, "Jorge"),
            new Membro(22, null, null, F, "Sônia"),
            new Membro(5, 3L, 20L, M, "Pedro"),
            new Membro(9, 3L, 20L, M, "Davi"),
            new Membro(12, 3L, 22L, M, "Léo"),
            new Membro(6, 21L, 4L, F, "Lia"),
            new Membro(8, 5L, 6L, M, "Kauã"),
            new Membro(10, 7L, null, M, "Tom"),
            new Membro(11, 10L, null, F, "Bia")));

    private final List<Par> pares = List.of(
            new Par(1, 2, TipoUniao.CASAMENTO, false),
            new Par(3, 20, TipoUniao.CASAMENTO, false),
            new Par(4, 21, TipoUniao.CASAMENTO, false),
            new Par(5, 6, TipoUniao.CASAMENTO, false));

    private List<Vinculo> calcular(long a, long b) {
        return new CalculoParentesco(membros, pares).calcular(a, b);
    }

    private List<String> titulos(long a, long b) {
        return calcular(a, b).stream().map(Vinculo::titulo).toList();
    }

    @Test
    void irmaosEMeioIrmaos() {
        assertEquals(List.of("Irmão"), titulos(5, 9));
        Vinculo meio = calcular(5, 12).get(0);
        assertEquals("Meio-irmão", meio.titulo());
        assertEquals(List.of("por parte de pai"), meio.lados());
        assertEquals("Pedro é meio-irmão de Léo, por parte de pai.", meio.frase());
    }

    @Test
    void paisAvosTiosESobrinhos() {
        assertEquals(List.of("Pai"), titulos(3, 5));
        assertEquals(List.of("Filho"), titulos(5, 3));
        Vinculo avo = calcular(2, 6).get(0);
        assertEquals("Avó", avo.titulo());
        assertEquals(List.of("por parte da mãe de Lia"), avo.lados());
        assertEquals("Tia", calcular(4, 5).get(0).titulo());
        assertEquals("Sobrinho", calcular(5, 7).get(0).titulo());
        assertEquals("Tio-avô", calcular(3, 11).get(0).titulo());
        assertEquals("Sobrinha-neta", calcular(11, 3).get(0).titulo());
    }

    @Test
    void primos() {
        Vinculo primos = calcular(5, 10).get(0);
        assertEquals("Primo de primeiro grau", primos.titulo());
        assertEquals("Pedro é primo de primeiro grau de Tom, por parte do pai de Pedro e por parte do pai de Tom.",
                primos.frase());
        assertEquals(List.of(1L, 2L), primos.ancestrais());
        assertEquals(List.of(5L, 3L, 1L), primos.caminhoA());
        assertEquals("Prima de primeiro grau, uma geração abaixo", calcular(11, 5).get(0).titulo());
        assertEquals("Primo de primeiro grau, uma geração acima", calcular(5, 11).get(0).titulo());
    }

    @Test
    void primosQueCasaramGeramParentescoPorMaisDeUmCaminho() {
        // Kauã é bisneto de João pelo pai e também pela mãe
        List<Vinculo> bisavo = calcular(1, 8);
        assertEquals(List.of("Bisavô", "Bisavô"), bisavo.stream().map(Vinculo::titulo).toList());
        assertEquals(List.of("por parte do pai de Kauã"), bisavo.get(0).lados());
        assertEquals(List.of("por parte da mãe de Kauã"), bisavo.get(1).lados());

        // Carlos é avô de Kauã (pai do pai) e tio-avô (irmão da avó materna Ana)
        List<String> carlos = titulos(3, 8);
        assertTrue(carlos.contains("Avô"), carlos.toString());
        assertTrue(carlos.contains("Tio-avô"), carlos.toString());

        // Tom é primo de Pedro e de Lia, então de Kauã por parte de pai e por parte de mãe
        List<Vinculo> tom = calcular(10, 8).stream().filter(v -> v.natureza() == Natureza.SANGUE).toList();
        assertEquals(2, tom.size());
        assertTrue(tom.stream().allMatch(v -> v.titulo().equals("Primo de primeiro grau, uma geração acima")));

        // Pedro e Lia: primos de primeiro grau e também marido e mulher
        List<String> casal = titulos(5, 6);
        assertEquals(List.of("Primo de primeiro grau", "Relacionamento"), casal);
    }

    @Test
    void parentesPorCasamento() {
        assertEquals(List.of("Relacionamento"), titulos(3, 20));
        assertTrue(titulos(1, 20).contains("Sogro"));
        assertTrue(titulos(20, 1).contains("Nora"));
        assertTrue(titulos(4, 20).contains("Cunhada"));
        assertTrue(titulos(21, 3).contains("Cunhado"));
        assertTrue(titulos(20, 12).contains("Madrasta"));
        assertTrue(titulos(12, 20).contains("Enteado"));
        assertTrue(titulos(21, 5).contains("Tio por casamento"));
    }

    @Test
    void semParentesco() {
        membros.add(new Membro(30, null, null, M, "Estranho"));
        assertTrue(calcular(30, 5).isEmpty());
    }
}
