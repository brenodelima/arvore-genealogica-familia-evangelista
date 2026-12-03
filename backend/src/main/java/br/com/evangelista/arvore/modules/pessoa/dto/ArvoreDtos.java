package br.com.evangelista.arvore.modules.pessoa.dto;

import java.time.LocalDate;
import java.util.List;

import br.com.evangelista.arvore.modules.foto.dto.FotoResponse;
import br.com.evangelista.arvore.modules.uniao.domain.MotivoFimUniao;
import br.com.evangelista.arvore.modules.uniao.domain.TipoUniao;

/** Estruturas devolvidas para desenhar a árvore. */
public final class ArvoreDtos {

    private ArvoreDtos() {
    }

    /** A árvore centrada numa pessoa: antepassados para cima, relacionamentos e descendentes para baixo. */
    public record ArvoreResponse(
            PessoaResumo pessoa,
            AncestralNo pai,
            AncestralNo mae,
            List<UniaoNo> unioes) {
    }

    public record AncestralNo(
            PessoaResumo pessoa,
            AncestralNo pai,
            AncestralNo mae,
            /* há mais gerações acima que não vieram nesta consulta */
            boolean temMaisAcima) {
    }

    public record DescendenteNo(
            PessoaResumo pessoa,
            List<UniaoNo> unioes,
            /* há filhos que não vieram nesta consulta */
            boolean temMaisAbaixo) {
    }

    /**
     * Um relacionamento e os filhos que vieram dele. Quando {@code uniaoId} é nulo, o relacionamento
     * não foi cadastrado e só é conhecido pelos filhos em comum; quando {@code parceiro} é nulo,
     * são filhos com o outro genitor desconhecido.
     */
    public record UniaoNo(
            Long uniaoId,
            TipoUniao tipo,
            LocalDate dataInicio,
            LocalDate dataFim,
            MotivoFimUniao motivoFim,
            String observacao,
            PessoaResumo parceiro,
            List<DescendenteNo> filhos) {
    }

    public record IrmaoResumo(PessoaResumo pessoa, boolean meioIrmao) {
    }

    /** Página de uma pessoa: dados, pais, relacionamentos com filhos, irmãos e fotos. */
    public record PessoaDetalhe(
            PessoaResponse pessoa,
            PessoaResumo pai,
            PessoaResumo mae,
            List<UniaoNo> unioes,
            List<IrmaoResumo> irmaos,
            List<FotoResponse> fotos,
            int fotosRestantes) {
    }
}
