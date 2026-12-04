package br.com.evangelista.arvore.modules.solicitacao.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import com.fasterxml.jackson.databind.JsonNode;

import br.com.evangelista.arvore.modules.pessoa.dto.PessoaDados;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResponse;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResumo;
import br.com.evangelista.arvore.modules.solicitacao.domain.OperacaoCorrecao;
import br.com.evangelista.arvore.modules.solicitacao.domain.StatusSolicitacao;
import br.com.evangelista.arvore.modules.solicitacao.domain.TipoRelacao;
import br.com.evangelista.arvore.modules.solicitacao.domain.TipoSolicitacao;
import br.com.evangelista.arvore.modules.uniao.domain.MotivoFimUniao;
import br.com.evangelista.arvore.modules.uniao.domain.TipoUniao;

public final class SolicitacaoDtos {

    private SolicitacaoDtos() {
    }

    /** Pedido enviado pelo site. O formato de {@code dados} depende do tipo (ver records abaixo). */
    public record SolicitacaoRequest(
            @NotNull(message = "Informe o tipo da solicitação.") TipoSolicitacao tipo,
            @NotNull(message = "Informe os dados da solicitação.") JsonNode dados,
            @Size(max = 2000, message = "A observação pode ter no máximo 2000 caracteres.") String observacao) {
    }

    /**
     * Ligação de uma pessoa (o "sujeito") com outra já cadastrada: "sujeito é [tipo] de [pessoaId]".
     * Em FILHO_DE, {@code outroGenitorId} é o outro pai/mãe (opcional). Em PARCEIRO_DE, os demais
     * campos descrevem o relacionamento.
     */
    public record RelacaoDados(
            @NotNull(message = "Informe o tipo de parentesco.") TipoRelacao tipo,
            @NotNull(message = "Informe com quem é o parentesco.") Long pessoaId,
            Long outroGenitorId,
            TipoUniao tipoUniao,
            LocalDate dataInicio,
            LocalDate dataFim,
            MotivoFimUniao motivoFim) {
    }

    /** NOVA_PESSOA: cadastrar um familiar e, opcionalmente, já ligá-lo a alguém. */
    public record NovaPessoaDados(
            @NotNull(message = "Informe os dados do familiar.") @Valid PessoaDados pessoa,
            @Valid RelacaoDados relacao) {
    }

    /** ALTERACAO_PESSOA: informações extras/correções sobre alguém (formulário completo). */
    public record AlteracaoPessoaDados(
            @NotNull(message = "Informe a pessoa.") Long pessoaId,
            @NotNull(message = "Informe os dados do familiar.") @Valid PessoaDados pessoa) {
    }

    /** NOVO_VINCULO: ligar duas pessoas já cadastradas. */
    public record VinculoDados(
            @NotNull(message = "Informe a pessoa.") Long pessoaId,
            @NotNull(message = "Informe o parentesco.") @Valid RelacaoDados relacao) {
    }

    /** Pedido para excluir um familiar; o motivo vai na observação da solicitação. */
    public record ExclusaoPessoaDados(
            @NotNull(message = "Informe a pessoa.") Long pessoaId) {
    }

    /**
     * Correção de vínculo. Campos usados por operação:
     * TROCAR_PAI/TROCAR_MAE: pessoaId e outroId (vazio = remover); REMOVER_FILHO: pessoaId (o filho) e outroId (o pai ou a mãe);
     * REMOVER_RELACIONAMENTO: uniaoId; MUDAR_TIPO_RELACIONAMENTO: uniaoId e tipoUniao; MOVER_FOTO: fotoId e outroId.
     */
    public record CorrecaoVinculoDados(
            @NotNull(message = "Informe o que corrigir.") OperacaoCorrecao operacao,
            Long pessoaId,
            Long outroId,
            Long uniaoId,
            TipoUniao tipoUniao,
            Long fotoId) {
    }

    public record AnaliseRequest(@Size(max = 2000) String resposta) {
    }

    public record SolicitacaoResponse(
            Long id,
            TipoSolicitacao tipo,
            StatusSolicitacao status,
            String resumo,
            JsonNode dados,
            String observacao,
            String resposta,
            Long autorId,
            String autorNome,
            String autorEmail,
            PessoaResumo pessoaReferencia,
            /* em ALTERACAO_PESSOA pendente: como a pessoa está hoje, para comparar */
            PessoaResponse pessoaAtual,
            Long pessoaCriadaId,
            String analisadoPor,
            LocalDateTime criadoEm,
            LocalDateTime analisadoEm) {
    }
}
