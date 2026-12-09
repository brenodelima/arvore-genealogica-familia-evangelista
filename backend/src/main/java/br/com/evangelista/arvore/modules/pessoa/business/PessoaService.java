package br.com.evangelista.arvore.modules.pessoa.business;

import java.time.LocalDate;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import br.com.evangelista.arvore.core.exception.NaoEncontradoException;
import br.com.evangelista.arvore.core.exception.NegocioException;
import br.com.evangelista.arvore.modules.foto.business.FotoService;
import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.pessoa.domain.Sexo;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaDados;
import br.com.evangelista.arvore.modules.solicitacao.domain.Solicitacao;
import br.com.evangelista.arvore.modules.uniao.domain.Uniao;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;

/** Cadastro de familiares e as regras de parentesco (sem ciclos, pai homem, mãe mulher, datas coerentes). */
@ApplicationScoped
@Transactional
public class PessoaService {

    public enum Papel {
        PAI, MAE
    }

    @Inject
    FotoService fotoService;

    public Pessoa obter(Long id) {
        if (id == null) {
            throw new NegocioException("Pessoa não informada.");
        }
        Pessoa pessoa = Pessoa.findById(id);
        if (pessoa == null) {
            throw new NaoEncontradoException("Pessoa " + id + " não encontrada.");
        }
        return pessoa;
    }

    public Pessoa criar(PessoaDados dados) {
        Pessoa pessoa = new Pessoa();
        aplicar(pessoa, dados);
        pessoa.persist();
        return pessoa;
    }

    public Pessoa atualizar(Long id, PessoaDados dados) {
        Pessoa pessoa = obter(id);
        aplicar(pessoa, dados);
        return pessoa;
    }

    /** Define o pai ou a mãe de alguém, conferindo as regras. */
    public void definirGenitor(Pessoa filho, Pessoa genitor, Papel papel) {
        Pessoa atual = papel == Papel.PAI ? filho.pai : filho.mae;
        if (atual != null && !atual.id.equals(genitor.id)) {
            throw new NegocioException(filho.nomeCompleto + " já tem " + (papel == Papel.PAI ? "pai" : "mãe")
                    + " cadastrado(a): " + atual.nomeCompleto + ".");
        }
        validarGenitor(filho, genitor, papel);
        if (papel == Papel.PAI) {
            filho.pai = genitor;
        } else {
            filho.mae = genitor;
        }
    }

    /**
     * Correção: põe outra pessoa como pai/mãe (novo) ou deixa sem (novo null), mesmo que já houvesse alguém.
     * Valida as mesmas regras do cadastro (sexo, ciclos, datas).
     */
    public void trocarGenitor(Pessoa filho, Pessoa novo, Papel papel) {
        if (novo != null) {
            Pessoa outroGenitor = papel == Papel.PAI ? filho.mae : filho.pai;
            if (outroGenitor != null && outroGenitor.id.equals(novo.id)) {
                throw new NegocioException(novo.nomeCompleto + " já está como " + (papel == Papel.PAI ? "mãe" : "pai")
                        + " de " + filho.nomeCompleto + ".");
            }
            if (novo.sexo == null || novo.sexo == Sexo.NAO_INFORMADO) {
                novo.sexo = papel == Papel.PAI ? Sexo.MASCULINO : Sexo.FEMININO;
            }
            validarGenitor(filho, novo, papel);
        }
        if (papel == Papel.PAI) {
            filho.pai = novo;
        } else {
            filho.mae = novo;
        }
    }

    public void excluir(Long id) {
        Pessoa pessoa = obter(id);
        Pessoa.update("pai = null where pai.id = ?1", id);
        Pessoa.update("mae = null where mae.id = ?1", id);
        Uniao.delete("pessoaA.id = ?1 or pessoaB.id = ?1", id);
        fotoService.excluirTodasDaPessoa(id);
        Usuario.update("pessoa = null where pessoa.id = ?1", id);
        Solicitacao.update("pessoaReferencia = null where pessoaReferencia.id = ?1", id);
        Solicitacao.update("pessoaCriada = null where pessoaCriada.id = ?1", id);
        pessoa.delete();
    }

    public List<Pessoa> buscar(String termo, int limite) {
        if (termo == null || termo.isBlank()) {
            return Pessoa.find("order by nomeCompleto").page(0, limite).list();
        }
        return Pessoa.buscarPorNome(termo, limite);
    }

    /**
     * Pessoa por onde a árvore começa: a do próprio usuário, se já vinculada; senão o antepassado
     * mais antigo cadastrado (sem pais), senão qualquer um.
     */
    public Pessoa inicial(Usuario usuario) {
        if (usuario.pessoa != null) {
            return usuario.pessoa;
        }
        return raizDaFamilia();
    }

    /**
     * O topo da família: entre quem não tem pais cadastrados, quem tem mais gerações abaixo.
     * Empate: nascido antes (sem data fica por último) e, por fim, o cadastrado primeiro.
     * Assim quem entrou na família pelo casamento não passa à frente do patriarca, mesmo sem datas.
     * Nulo se a árvore está vazia.
     */
    public Pessoa raizDaFamilia() {
        List<Pessoa> todas = Pessoa.listAll();
        Map<Long, List<Pessoa>> filhos = new HashMap<>();
        for (Pessoa p : todas) {
            if (p.pai != null) filhos.computeIfAbsent(p.pai.id, k -> new ArrayList<>()).add(p);
            if (p.mae != null) filhos.computeIfAbsent(p.mae.id, k -> new ArrayList<>()).add(p);
        }
        Map<Long, Integer> memo = new HashMap<>();
        Comparator<Pessoa> ordem = Comparator
                .comparing((Pessoa p) -> -geracoesAbaixo(p.id, filhos, memo))
                .thenComparing(p -> p.dataNascimento, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(p -> p.id);
        return todas.stream().filter(p -> p.pai == null && p.mae == null).min(ordem)
                .orElse(todas.stream().min(Comparator.comparing((Pessoa p) -> p.id)).orElse(null));
    }

    /** Quantas gerações há a partir desta pessoa (ela mesma conta 1). Não há ciclos: o cadastro os impede. */
    private static int geracoesAbaixo(Long id, Map<Long, List<Pessoa>> filhos, Map<Long, Integer> memo) {
        Integer pronto = memo.get(id);
        if (pronto != null) return pronto;
        int max = 0;
        for (Pessoa f : filhos.getOrDefault(id, List.of())) {
            max = Math.max(max, geracoesAbaixo(f.id, filhos, memo));
        }
        memo.put(id, max + 1);
        return max + 1;
    }

    private void aplicar(Pessoa pessoa, PessoaDados d) {
        if (d == null || d.nomeCompleto() == null || d.nomeCompleto().isBlank()) {
            throw new NegocioException("Informe o nome completo do familiar.");
        }
        Sexo sexo = d.sexo() == null ? Sexo.NAO_INFORMADO : d.sexo();
        if (pessoa.id != null && sexo != pessoa.sexo) {
            if (sexo == Sexo.FEMININO && Pessoa.count("pai.id", pessoa.id) > 0) {
                throw new NegocioException(pessoa.nomeCompleto + " está cadastrado como pai de alguém; não pode ser do sexo feminino.");
            }
            if (sexo == Sexo.MASCULINO && Pessoa.count("mae.id", pessoa.id) > 0) {
                throw new NegocioException(pessoa.nomeCompleto + " está cadastrada como mãe de alguém; não pode ser do sexo masculino.");
            }
        }
        if (d.dataNascimento() != null && d.dataNascimento().isAfter(LocalDate.now())) {
            throw new NegocioException("A data de nascimento não pode estar no futuro.");
        }
        if (d.dataFalecimento() != null && d.dataNascimento() != null && d.dataFalecimento().isBefore(d.dataNascimento())) {
            throw new NegocioException("A data de falecimento é anterior à data de nascimento.");
        }

        pessoa.nomeCompleto = d.nomeCompleto().trim().replaceAll("\\s+", " ");
        pessoa.apelido = apelidos(d.apelido());
        pessoa.sexo = sexo;
        pessoa.dataNascimento = d.dataNascimento();
        pessoa.localNascimento = textoOuNulo(d.localNascimento());
        pessoa.dataFalecimento = d.dataFalecimento();
        pessoa.falecido = Boolean.TRUE.equals(d.falecido()) || d.dataFalecimento() != null;
        pessoa.localFalecimento = pessoa.falecido ? textoOuNulo(d.localFalecimento()) : null;
        pessoa.telefone = textoOuNulo(d.telefone());
        pessoa.biografia = textoOuNulo(d.biografia());

        Pessoa pai = d.paiId() == null ? null : obter(d.paiId());
        Pessoa mae = d.maeId() == null ? null : obter(d.maeId());
        validarGenitor(pessoa, pai, Papel.PAI);
        validarGenitor(pessoa, mae, Papel.MAE);
        if (pai != null && mae != null && pai.id.equals(mae.id)) {
            throw new NegocioException("Pai e mãe não podem ser a mesma pessoa.");
        }
        pessoa.pai = pai;
        pessoa.mae = mae;
    }

    private void validarGenitor(Pessoa filho, Pessoa genitor, Papel papel) {
        if (genitor == null) {
            return;
        }
        String nomePapel = papel == Papel.PAI ? "pai" : "mãe";
        if (papel == Papel.PAI && genitor.sexo == Sexo.FEMININO) {
            throw new NegocioException(genitor.nomeCompleto + " é do sexo feminino e não pode ser o pai.");
        }
        if (papel == Papel.MAE && genitor.sexo == Sexo.MASCULINO) {
            throw new NegocioException(genitor.nomeCompleto + " é do sexo masculino e não pode ser a mãe.");
        }
        if (filho.id != null) {
            if (filho.id.equals(genitor.id)) {
                throw new NegocioException("Uma pessoa não pode ser " + nomePapel + " de si mesma.");
            }
            if (ehAntepassado(filho, genitor)) {
                throw new NegocioException(genitor.nomeCompleto + " é descendente de " + filho.nomeCompleto
                        + " e não pode ser " + nomePapel + " dele(a).");
            }
        }
        if (filho.dataNascimento != null && genitor.dataNascimento != null
                && !genitor.dataNascimento.isBefore(filho.dataNascimento)) {
            throw new NegocioException(genitor.nomeCompleto + " nasceu depois de " + filho.nomeCompleto
                    + " e não pode ser " + nomePapel + " dele(a).");
        }
    }

    /** {@code candidato} aparece entre os antepassados de {@code pessoa}? */
    private boolean ehAntepassado(Pessoa candidato, Pessoa pessoa) {
        Deque<Pessoa> fila = new ArrayDeque<>();
        Set<Long> visitados = new HashSet<>();
        fila.add(pessoa);
        while (!fila.isEmpty()) {
            Pessoa atual = fila.poll();
            if (!visitados.add(atual.id)) {
                continue;
            }
            if (atual.id.equals(candidato.id)) {
                return true;
            }
            if (atual.pai != null) {
                fila.add(atual.pai);
            }
            if (atual.mae != null) {
                fila.add(atual.mae);
            }
        }
        return false;
    }

    /**
     * A pessoa pode ter vários apelidos, guardados separados por vírgula.
     * " Zezinho ,, Seu  Zé " → "Zezinho, Seu Zé": sem espaços sobrando e sem vazios.
     * O mesmo apelido duas vezes (sem diferença de acento nem de maiúsculas: "Zé" e "ze") é recusado.
     */
    static String apelidos(String texto) {
        if (texto == null) {
            return null;
        }
        java.util.Map<String, String> unicos = new java.util.LinkedHashMap<>();
        for (String parte : texto.split(",")) {
            String apelido = parte.trim().replaceAll("\\s+", " ");
            if (apelido.isEmpty()) {
                continue;
            }
            String repetido = unicos.putIfAbsent(Pessoa.semAcento(apelido), apelido);
            if (repetido != null) {
                throw new NegocioException("O apelido \"" + apelido + "\" foi informado mais de uma vez.");
            }
        }
        return unicos.isEmpty() ? null : String.join(", ", unicos.values());
    }

    private static String textoOuNulo(String texto) {
        return texto == null || texto.isBlank() ? null : texto.trim();
    }
}
