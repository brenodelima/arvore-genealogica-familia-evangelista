package br.com.evangelista.arvore.modules.pessoa.business;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import br.com.evangelista.arvore.modules.foto.business.FotoService;
import br.com.evangelista.arvore.modules.foto.domain.Foto;
import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.pessoa.dto.ArvoreDtos.AncestralNo;
import br.com.evangelista.arvore.modules.pessoa.dto.ArvoreDtos.ArvoreResponse;
import br.com.evangelista.arvore.modules.pessoa.dto.ArvoreDtos.DescendenteNo;
import br.com.evangelista.arvore.modules.pessoa.dto.ArvoreDtos.IrmaoResumo;
import br.com.evangelista.arvore.modules.pessoa.dto.ArvoreDtos.PessoaDetalhe;
import br.com.evangelista.arvore.modules.pessoa.dto.ArvoreDtos.UniaoNo;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResponse;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResumo;
import br.com.evangelista.arvore.modules.uniao.domain.Uniao;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;

/**
 * Monta a árvore a partir de uma pessoa. Os relacionamentos de alguém são a soma das uniões
 * cadastradas com os casais deduzidos pelos filhos: assim um pai com filhos de três mulheres
 * diferentes aparece com três relacionamentos, cada um com seus filhos.
 */
@ApplicationScoped
@Transactional
public class ArvoreService {

    public static final int MAXIMO_GERACOES = 8;

    @Inject
    PessoaService pessoaService;

    @Inject
    FotoService fotoService;

    public ArvoreResponse montar(Long pessoaId, int geracoesAcima, int geracoesAbaixo) {
        int acima = limitar(geracoesAcima);
        int abaixo = limitar(geracoesAbaixo);
        Pessoa pessoa = pessoaService.obter(pessoaId);
        return new ArvoreResponse(
                PessoaResumo.de(pessoa),
                acima > 0 ? ancestral(pessoa.pai, acima - 1) : null,
                acima > 0 ? ancestral(pessoa.mae, acima - 1) : null,
                abaixo > 0 ? unioesDe(pessoa, abaixo - 1) : List.of());
    }

    /** @param usuario quem está vendo; null = visitante (sem telefone, só fotos aprovadas) */
    public PessoaDetalhe detalhe(Long pessoaId, Usuario usuario) {
        Pessoa pessoa = pessoaService.obter(pessoaId);
        var fotos = fotoService.listar(pessoaId, usuario);
        long totalFotos = Foto.count("pessoa.id", pessoaId);
        PessoaResponse dados = PessoaResponse.de(pessoa);
        return new PessoaDetalhe(
                usuario == null ? dados.semTelefone() : dados,
                PessoaResumo.de(pessoa.pai),
                PessoaResumo.de(pessoa.mae),
                unioesDe(pessoa, 0),
                irmaos(pessoa),
                fotos,
                (int) Math.max(0, Foto.MAXIMO_POR_PESSOA - totalFotos));
    }

    /**
     * Relacionamentos de uma pessoa com os filhos de cada um.
     *
     * @param niveisAbaixoDosFilhos quantas gerações carregar abaixo de cada filho (0 = só os filhos)
     */
    public List<UniaoNo> unioesDe(Pessoa pessoa, int niveisAbaixoDosFilhos) {
        Map<Long, Pessoa> outrosGenitores = new LinkedHashMap<>();
        Map<Long, List<Pessoa>> filhosPorOutroGenitor = new LinkedHashMap<>();
        List<Pessoa> filhosSemOutroGenitor = new ArrayList<>();

        for (Pessoa filho : Pessoa.filhosDe(pessoa.id)) {
            Pessoa outro = filho.pai != null && Objects.equals(filho.pai.id, pessoa.id) ? filho.mae : filho.pai;
            if (outro == null) {
                filhosSemOutroGenitor.add(filho);
            } else {
                outrosGenitores.putIfAbsent(outro.id, outro);
                filhosPorOutroGenitor.computeIfAbsent(outro.id, k -> new ArrayList<>()).add(filho);
            }
        }

        List<UniaoNo> resultado = new ArrayList<>();
        Set<Long> parceirosJaListados = new HashSet<>();
        for (Uniao uniao : Uniao.daPessoa(pessoa.id)) {
            Pessoa parceiro = uniao.parceiroDe(pessoa.id);
            // Se o casal tiver duas uniões (ex.: casou, separou e voltou), os filhos ficam na primeira
            List<Pessoa> filhos = parceirosJaListados.add(parceiro.id)
                    ? filhosPorOutroGenitor.getOrDefault(parceiro.id, List.of())
                    : List.of();
            resultado.add(new UniaoNo(uniao.id, uniao.tipo, uniao.dataInicio, uniao.dataFim, uniao.motivoFim,
                    uniao.observacao, PessoaResumo.de(parceiro), descendentes(filhos, niveisAbaixoDosFilhos)));
        }
        // Casais que só se conhecem pelos filhos (relacionamento não cadastrado)
        outrosGenitores.forEach((id, outro) -> {
            if (!parceirosJaListados.contains(id)) {
                resultado.add(new UniaoNo(null, null, null, null, null, null, PessoaResumo.de(outro),
                        descendentes(filhosPorOutroGenitor.get(id), niveisAbaixoDosFilhos)));
            }
        });
        if (!filhosSemOutroGenitor.isEmpty()) {
            resultado.add(new UniaoNo(null, null, null, null, null, null, null,
                    descendentes(filhosSemOutroGenitor, niveisAbaixoDosFilhos)));
        }
        return resultado;
    }

    private AncestralNo ancestral(Pessoa pessoa, int niveisAcima) {
        if (pessoa == null) {
            return null;
        }
        boolean temPais = pessoa.pai != null || pessoa.mae != null;
        return new AncestralNo(
                PessoaResumo.de(pessoa),
                niveisAcima > 0 ? ancestral(pessoa.pai, niveisAcima - 1) : null,
                niveisAcima > 0 ? ancestral(pessoa.mae, niveisAcima - 1) : null,
                niveisAcima == 0 && temPais);
    }

    private List<DescendenteNo> descendentes(List<Pessoa> filhos, int niveisAbaixo) {
        return filhos.stream().map(f -> descendente(f, niveisAbaixo)).toList();
    }

    private DescendenteNo descendente(Pessoa pessoa, int niveisAbaixo) {
        if (niveisAbaixo > 0) {
            return new DescendenteNo(PessoaResumo.de(pessoa), unioesDe(pessoa, niveisAbaixo - 1), false);
        }
        boolean temFilhos = Pessoa.count("pai.id = ?1 or mae.id = ?1", pessoa.id) > 0;
        boolean temUnioes = Uniao.count("pessoaA.id = ?1 or pessoaB.id = ?1", pessoa.id) > 0;
        return new DescendenteNo(PessoaResumo.de(pessoa), List.of(), temFilhos || temUnioes);
    }

    private List<IrmaoResumo> irmaos(Pessoa pessoa) {
        if (pessoa.pai == null && pessoa.mae == null) {
            return List.of();
        }
        List<Pessoa> candidatos = Pessoa.list(
                "id <> ?1 and (pai.id = ?2 or mae.id = ?3) order by dataNascimento nulls last, nomeCompleto",
                pessoa.id,
                pessoa.pai == null ? -1L : pessoa.pai.id,
                pessoa.mae == null ? -1L : pessoa.mae.id);
        return candidatos.stream()
                .map(irmao -> new IrmaoResumo(PessoaResumo.de(irmao),
                        !(mesmo(irmao.pai, pessoa.pai) && mesmo(irmao.mae, pessoa.mae))))
                .toList();
    }

    /** Mesmo genitor (ou ambos desconhecidos). */
    private static boolean mesmo(Pessoa a, Pessoa b) {
        return a == null ? b == null : b != null && a.id.equals(b.id);
    }

    private static int limitar(int geracoes) {
        return Math.max(0, Math.min(MAXIMO_GERACOES, geracoes));
    }
}
