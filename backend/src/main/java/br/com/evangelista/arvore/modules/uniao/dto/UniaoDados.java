package br.com.evangelista.arvore.modules.uniao.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import br.com.evangelista.arvore.modules.uniao.domain.MotivoFimUniao;
import br.com.evangelista.arvore.modules.uniao.domain.TipoUniao;

public record UniaoDados(
        @NotNull(message = "Informe a primeira pessoa do relacionamento.") Long pessoaAId,
        @NotNull(message = "Informe a segunda pessoa do relacionamento.") Long pessoaBId,
        TipoUniao tipo,
        LocalDate dataInicio,
        LocalDate dataFim,
        MotivoFimUniao motivoFim,
        @Size(max = 1000) String observacao) {
}
