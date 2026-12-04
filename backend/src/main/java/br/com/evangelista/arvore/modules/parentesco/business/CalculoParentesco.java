package br.com.evangelista.arvore.modules.parentesco.business;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import br.com.evangelista.arvore.modules.pessoa.domain.Sexo;
import br.com.evangelista.arvore.modules.uniao.domain.TipoUniao;

/**
 * Descobre como duas pessoas da família são parentes, só com pai, mãe e relacionamentos.
 *
 * <p>Parentesco de sangue: procura os ancestrais em comum e os caminhos de cada pessoa até eles. Um caminho só
 * conta se os dois lados não passam por ninguém em comum antes do ancestral (senão o parentesco "de verdade"
 * está mais abaixo: dois irmãos também têm os avós em comum, mas são irmãos e não primos). Como há familiares
 * que casaram dentro da própria família, duas pessoas podem ser parentes por mais de um caminho
 * (ex.: primos por parte de pai e também por parte de mãe): cada caminho vira um vínculo.
 *
 * <p>Parentesco por casamento: relacionamento entre as duas, sogro(a), genro/nora, cunhado(a), padrasto/madrasta,
 * enteado(a) e tio(a) por casamento.
 *
 * <p>Classe sem banco de dados, para ser testada com famílias montadas na mão.
 */
public final class CalculoParentesco {

    /** Gerações que se sobe na árvore procurando ancestrais em comum. */
    static final int MAXIMO_GERACOES = 15;
    /** Limite de caminhos por pessoa, para nunca travar com árvores muito entrelaçadas. */
    private static final int MAXIMO_CAMINHOS = 20_000;

    /** nome: como a pessoa é chamada nas frases (apelido ou primeiro nome). */
    public record Membro(long id, Long pai, Long mae, Sexo sexo, String nome) {
    }

    /** Relacionamento cadastrado entre duas pessoas. */
    public record Par(long a, long b, TipoUniao tipo, boolean encerrado) {
    }

    public enum Natureza {
        SANGUE, CASAMENTO
    }

    /**
     * Um jeito de as duas pessoas serem parentes.
     *
     * @param titulo      ex.: "Primo de primeiro grau" (do ponto de vista da primeira pessoa)
     * @param frase       ex.: "Breno é primo de primeiro grau de Ana, por parte do pai de Breno e da mãe de Ana."
     * @param lados       ex.: ["por parte do pai de Breno", "por parte da mãe de Ana"]
     * @param ancestrais  ancestrais em comum (sangue)
     * @param caminhoA    da primeira pessoa até o ancestral em comum, inclusive (sangue)
     * @param caminhoB    da segunda pessoa até o ancestral em comum, inclusive (sangue)
     * @param via         a pessoa que liga as duas pelo casamento (casamento)
     */
    public record Vinculo(Natureza natureza, String titulo, String frase, List<String> lados, List<Long> ancestrais,
            List<Long> caminhoA, List<Long> caminhoB, Long via) {
    }

    /** Parentesco de sangue: m gerações da pessoa A até o ancestral, n gerações da pessoa B. */
    record Laco(int m, int n, List<Long> caminhoA, List<Long> caminhoB, Set<Long> ancestrais) {
    }

    private final Map<Long, Membro> membros;
    private final List<Par> pares;
    private final Map<Long, Map<Long, List<List<Long>>>> caminhosPorPessoa = new HashMap<>();

    public CalculoParentesco(Iterable<Membro> membros, List<Par> pares) {
        this.membros = new HashMap<>();
        membros.forEach(p -> this.membros.put(p.id(), p));
        this.pares = pares;
    }

    public List<Vinculo> calcular(long a, long b) {
        Membro pa = membro(a);
        Membro pb = membro(b);
        List<Vinculo> vinculos = new ArrayList<>();
        for (Laco l : sangue(a, b)) {
            vinculos.add(vinculoDeSangue(l, pa, pb));
        }
        vinculos.addAll(porCasamento(pa, pb, vinculos.isEmpty()));
        return vinculos;
    }

    // ---------------------------------------------------------------------------------------------
    // Sangue
    // ---------------------------------------------------------------------------------------------

    List<Laco> sangue(long a, long b) {
        if (a == b) {
            return List.of();
        }
        Map<Long, List<List<Long>>> deA = caminhos(a);
        Map<Long, List<List<Long>>> deB = caminhos(b);

        // Agrupa os caminhos que só diferem no ancestral do topo (o casal de avós, o pai e a mãe dos irmãos...)
        Map<List<Object>, Laco> lacos = new LinkedHashMap<>();
        for (Map.Entry<Long, List<List<Long>>> e : deA.entrySet()) {
            List<List<Long>> doOutro = deB.get(e.getKey());
            if (doOutro == null) {
                continue;
            }
            for (List<Long> ca : e.getValue()) {
                for (List<Long> cb : doOutro) {
                    if (!separados(ca, cb)) {
                        continue;
                    }
                    int m = ca.size() - 1;
                    int n = cb.size() - 1;
                    List<Object> chave = List.of(m, n, ca.subList(0, m), cb.subList(0, n));
                    lacos.computeIfAbsent(chave, k -> new Laco(m, n, ca, cb, new LinkedHashSet<>()))
                            .ancestrais().add(e.getKey());
                }
            }
        }
        List<Laco> lista = new ArrayList<>(lacos.values());
        lista.sort(Comparator.comparingInt((Laco l) -> l.m() + l.n()).thenComparingInt(l -> Math.max(l.m(), l.n())));
        return lista;
    }

    /** Os dois caminhos só podem se encontrar no ancestral do topo. */
    private static boolean separados(List<Long> ca, List<Long> cb) {
        Set<Long> abaixoA = new HashSet<>(ca.subList(0, ca.size() - 1));
        Set<Long> abaixoB = new HashSet<>(cb.subList(0, cb.size() - 1));
        return cb.stream().noneMatch(abaixoA::contains) && ca.stream().noneMatch(abaixoB::contains);
    }

    /** Todos os caminhos de subida a partir da pessoa (ela mesma incluída), agrupados pelo ancestral do topo. */
    private Map<Long, List<List<Long>>> caminhos(long id) {
        return caminhosPorPessoa.computeIfAbsent(id, k -> {
            Map<Long, List<List<Long>>> porTopo = new HashMap<>();
            List<Long> inicio = new ArrayList<>();
            inicio.add(id);
            int[] total = { 0 };
            subir(inicio, porTopo, total);
            return porTopo;
        });
    }

    private void subir(List<Long> caminho, Map<Long, List<List<Long>>> porTopo, int[] total) {
        if (total[0]++ >= MAXIMO_CAMINHOS) {
            return;
        }
        Long topo = caminho.get(caminho.size() - 1);
        porTopo.computeIfAbsent(topo, k -> new ArrayList<>()).add(List.copyOf(caminho));
        if (caminho.size() > MAXIMO_GERACOES) {
            return;
        }
        Membro m = membros.get(topo);
        if (m == null) {
            return;
        }
        for (Long pai : new Long[] { m.pai(), m.mae() }) {
            if (pai != null && membros.containsKey(pai) && !caminho.contains(pai)) {
                caminho.add(pai);
                subir(caminho, porTopo, total);
                caminho.remove(caminho.size() - 1);
            }
        }
    }

    private Vinculo vinculoDeSangue(Laco l, Membro a, Membro b) {
        String titulo = tituloDeSangue(l, a.sexo());
        List<String> lados = lados(l, a, b);
        return new Vinculo(Natureza.SANGUE, maiuscula(titulo), frase(a, titulo, b, lados), lados,
                List.copyOf(l.ancestrais()), l.caminhoA(), l.caminhoB(), null);
    }

    /** O que A é de B. */
    static String tituloDeSangue(Laco l, Sexo sexo) {
        int m = l.m();
        int n = l.n();
        if (m == 0) {
            return ascendente(n, sexo);
        }
        if (n == 0) {
            return descendente(m, sexo);
        }
        if (m == 1 && n == 1) {
            return l.ancestrais().size() >= 2 ? g(sexo, "irmão", "irmã") : g(sexo, "meio-irmão", "meia-irmã");
        }
        if (m == 1) {
            return tio(n, sexo);
        }
        if (n == 1) {
            return sobrinho(m, sexo);
        }
        int grau = Math.min(m, n) - 1;
        int diferenca = Math.abs(m - n);
        String primo = g(sexo, "primo", "prima") + " de " + ordinal(grau) + " grau";
        if (diferenca == 0) {
            return primo;
        }
        return primo + ", " + geracoes(diferenca) + (m > n ? " abaixo" : " acima");
    }

    /**
     * De que lado da família vem o parentesco: conta para quem está mais abaixo na árvore
     * (o sobrinho, o neto, os dois primos). Pai e filho, ou irmãos completos, não têm lado.
     */
    private List<String> lados(Laco l, Membro a, Membro b) {
        List<String> lados = new ArrayList<>();
        boolean meioIrmao = l.m() == 1 && l.n() == 1 && l.ancestrais().size() < 2;
        if (meioIrmao) {
            lados.add("por parte de " + (lado(l.caminhoA()) ? "pai" : "mãe"));
            return lados;
        }
        if (l.m() >= 2) {
            lados.add(textoLado(l.caminhoA(), a));
        }
        if (l.n() >= 2) {
            lados.add(textoLado(l.caminhoB(), b));
        }
        return lados;
    }

    /** true se o caminho sobe pelo pai; false se pela mãe. */
    private boolean lado(List<Long> caminho) {
        Membro m = membros.get(caminho.get(0));
        return Objects.equals(m.pai(), caminho.get(1));
    }

    private String textoLado(List<Long> caminho, Membro pessoa) {
        return (lado(caminho) ? "por parte do pai de " : "por parte da mãe de ") + primeiroNome(pessoa);
    }

    // ---------------------------------------------------------------------------------------------
    // Casamento
    // ---------------------------------------------------------------------------------------------

    private List<Vinculo> porCasamento(Membro a, Membro b, boolean semSangue) {
        List<Vinculo> vinculos = new ArrayList<>();
        Set<String> vistos = new HashSet<>();
        Map<Long, Par> parceirosDeA = parceiros(a.id());
        Map<Long, Par> parceirosDeB = parceiros(b.id());

        if (parceirosDeA.containsKey(b.id())) {
            Par par = parceirosDeA.get(b.id());
            String titulo = par == null ? "Pais dos mesmos filhos" : rotuloUniao(par.tipo()) + (par.encerrado() ? " (encerrado)" : "");
            String frase = par == null
                    ? primeiroNome(a) + " e " + primeiroNome(b) + " tiveram filhos juntos."
                    : primeiroNome(a) + " e " + primeiroNome(b) + (par.encerrado() ? " tiveram" : " têm") + " um relacionamento.";
            vinculos.add(new Vinculo(Natureza.CASAMENTO, titulo, frase, List.of(), List.of(), List.of(), List.of(), null));
        }

        List<Vinculo> genericos = new ArrayList<>();

        // A é parente de sangue de quem se relaciona com B: sogro(a), cunhado(a), enteado(a)...
        for (Long s : parceirosDeB.keySet()) {
            if (s == a.id()) {
                continue;
            }
            Membro parceiro = membro(s);
            for (Laco l : sangue(a.id(), s)) {
                String titulo = null;
                if (l.m() == 0 && l.n() == 1) {
                    titulo = g(a.sexo(), "sogro", "sogra");
                } else if (l.m() == 1 && l.n() == 1) {
                    titulo = g(a.sexo(), "cunhado", "cunhada");
                } else if (l.m() == 1 && l.n() == 0 && !filhoDe(a, b.id())) {
                    titulo = g(a.sexo(), "enteado", "enteada");
                }
                String parte = primeiroNome(a) + " é " + tituloDeSangue(l, a.sexo()) + " de " + primeiroNome(parceiro)
                        + ", que " + relacionouSe(s, b.id()) + " " + primeiroNome(b) + ".";
                adicionar(titulo, parte, s, a, b, vinculos, genericos, vistos);
            }
        }

        // Quem se relaciona com A é parente de sangue de B: genro/nora, cunhado(a), padrasto/madrasta, tio(a)...
        for (Long s : parceirosDeA.keySet()) {
            if (s == b.id()) {
                continue;
            }
            Membro parceiro = membro(s);
            for (Laco l : sangue(s, b.id())) {
                String titulo = null;
                if (l.m() == 1 && l.n() == 0) {
                    titulo = g(a.sexo(), "genro", "nora");
                } else if (l.m() == 1 && l.n() == 1) {
                    titulo = g(a.sexo(), "cunhado", "cunhada");
                } else if (l.m() == 0 && l.n() == 1 && !filhoDe(b, a.id())) {
                    titulo = g(a.sexo(), "padrasto", "madrasta");
                } else if (l.m() == 1 && l.n() >= 2) {
                    titulo = tio(l.n(), a.sexo()) + " por casamento";
                }
                String parte = primeiroNome(a) + " " + relacionouSe(a.id(), s) + " " + primeiroNome(parceiro) + ", que é "
                        + tituloDeSangue(l, parceiro.sexo()) + " de " + primeiroNome(b) + ".";
                adicionar(titulo, parte, s, a, b, vinculos, genericos, vistos);
            }
        }

        // Os demais parentes por casamento só aparecem se não houver nada mais próximo
        if (semSangue && vinculos.isEmpty()) {
            vinculos.addAll(genericos.stream().limit(3).toList());
        }
        return vinculos;
    }

    private void adicionar(String titulo, String explicacao, Long via, Membro a, Membro b, List<Vinculo> nomeados,
            List<Vinculo> genericos, Set<String> vistos) {
        if (titulo == null) {
            if (vistos.add("g" + explicacao)) {
                genericos.add(new Vinculo(Natureza.CASAMENTO, "Parente por casamento", explicacao, List.of(), List.of(),
                        List.of(), List.of(), via));
            }
            return;
        }
        if (vistos.add(titulo + via)) {
            String frase = primeiroNome(a) + " é " + titulo + " de " + primeiroNome(b) + ". " + explicacao;
            nomeados.add(new Vinculo(Natureza.CASAMENTO, maiuscula(titulo), frase, List.of(), List.of(), List.of(),
                    List.of(), via));
        }
    }

    /** Parceiros da pessoa: relacionamentos cadastrados e quem teve filhos com ela (valor null). */
    private Map<Long, Par> parceiros(long id) {
        Map<Long, Par> parceiros = new LinkedHashMap<>();
        for (Par p : pares) {
            if (p.a() == id) {
                parceiros.put(p.b(), p);
            } else if (p.b() == id) {
                parceiros.put(p.a(), p);
            }
        }
        for (Membro m : membros.values()) {
            if (m.pai() != null && m.mae() != null) {
                if (m.pai() == id) {
                    parceiros.putIfAbsent(m.mae(), null);
                } else if (m.mae() == id) {
                    parceiros.putIfAbsent(m.pai(), null);
                }
            }
        }
        parceiros.remove(id);
        return parceiros;
    }

    private String relacionouSe(long x, long y) {
        Par par = parceiros(x).get(y);
        if (par == null) {
            return "teve filhos com";
        }
        return par.encerrado() ? "teve um relacionamento com" : "tem um relacionamento com";
    }

    private boolean filhoDe(Membro filho, long pai) {
        return Objects.equals(filho.pai(), pai) || Objects.equals(filho.mae(), pai);
    }

    // ---------------------------------------------------------------------------------------------
    // Nomes
    // ---------------------------------------------------------------------------------------------

    static String ascendente(int n, Sexo s) {
        return switch (n) {
            case 1 -> g(s, "pai", "mãe");
            case 2 -> g(s, "avô", "avó");
            case 3 -> g(s, "bisavô", "bisavó");
            case 4 -> g(s, "trisavô", "trisavó");
            case 5 -> g(s, "tetravô", "tetravó");
            case 6 -> g(s, "pentavô", "pentavó");
            default -> "ancestral (" + n + " gerações acima)";
        };
    }

    static String descendente(int m, Sexo s) {
        return switch (m) {
            case 1 -> g(s, "filho", "filha");
            case 2 -> g(s, "neto", "neta");
            case 3 -> g(s, "bisneto", "bisneta");
            case 4 -> g(s, "trineto", "trineta");
            case 5 -> g(s, "tetraneto", "tetraneta");
            case 6 -> g(s, "pentaneto", "pentaneta");
            default -> "descendente (" + m + " gerações abaixo)";
        };
    }

    static String tio(int n, Sexo s) {
        return switch (n) {
            case 2 -> g(s, "tio", "tia");
            case 3 -> g(s, "tio-avô", "tia-avó");
            case 4 -> g(s, "tio-bisavô", "tia-bisavó");
            case 5 -> g(s, "tio-trisavô", "tia-trisavó");
            case 6 -> g(s, "tio-tetravô", "tia-tetravó");
            default -> g(s, "tio", "tia") + " (" + (n - 1) + " gerações acima)";
        };
    }

    static String sobrinho(int m, Sexo s) {
        return switch (m) {
            case 2 -> g(s, "sobrinho", "sobrinha");
            case 3 -> g(s, "sobrinho-neto", "sobrinha-neta");
            case 4 -> g(s, "sobrinho-bisneto", "sobrinha-bisneta");
            case 5 -> g(s, "sobrinho-trineto", "sobrinha-trineta");
            case 6 -> g(s, "sobrinho-tetraneto", "sobrinha-tetraneta");
            default -> g(s, "sobrinho", "sobrinha") + " (" + (m - 1) + " gerações abaixo)";
        };
    }

    private static final String[] ORDINAIS = { "", "primeiro", "segundo", "terceiro", "quarto", "quinto", "sexto",
            "sétimo", "oitavo", "nono", "décimo" };

    static String ordinal(int n) {
        return n < ORDINAIS.length ? ORDINAIS[n] : n + "º";
    }

    private static String geracoes(int n) {
        return switch (n) {
            case 1 -> "uma geração";
            case 2 -> "duas gerações";
            case 3 -> "três gerações";
            default -> n + " gerações";
        };
    }

    static String rotuloUniao(TipoUniao tipo) {
        if (tipo == null) {
            return "Relacionamento";
        }
        return switch (tipo) {
            case UNIAO_ESTAVEL -> "União estável";
            case NAMORO -> "Namoro";
            case RELACIONAMENTO_EVENTUAL -> "Relacionamento eventual";
            default -> "Relacionamento";
        };
    }

    /** Palavra no masculino ou no feminino; sem sexo informado, as duas. */
    static String g(Sexo s, String masculino, String feminino) {
        if (s == Sexo.FEMININO) {
            return feminino;
        }
        if (s == Sexo.MASCULINO) {
            return masculino;
        }
        return masculino + "/" + feminino;
    }

    private static String frase(Membro a, String titulo, Membro b, List<String> lados) {
        return primeiroNome(a) + " é " + titulo + " de " + primeiroNome(b)
                + (lados.isEmpty() ? "" : ", " + String.join(" e ", lados)) + ".";
    }

    /** Como a pessoa aparece nas frases (o serviço manda o apelido ou o primeiro nome). */
    private static String primeiroNome(Membro m) {
        return m.nome() == null ? "" : m.nome().trim();
    }

    private static String maiuscula(String s) {
        return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private Membro membro(long id) {
        Membro m = membros.get(id);
        if (m == null) {
            throw new IllegalArgumentException("Pessoa " + id + " não está na família");
        }
        return m;
    }
}
