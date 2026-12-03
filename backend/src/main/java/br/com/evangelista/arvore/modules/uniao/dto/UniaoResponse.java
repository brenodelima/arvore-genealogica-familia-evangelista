package br.com.evangelista.arvore.modules.uniao.dto;

import java.time.LocalDate;

import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResumo;
import br.com.evangelista.arvore.modules.uniao.domain.MotivoFimUniao;
import br.com.evangelista.arvore.modules.uniao.domain.TipoUniao;
import br.com.evangelista.arvore.modules.uniao.domain.Uniao;

public record UniaoResponse(
        Long id,
        PessoaResumo pessoaA,
        PessoaResumo pessoaB,
        TipoUniao tipo,
        LocalDate dataInicio,
        LocalDate dataFim,
        MotivoFimUniao motivoFim,
        String observacao) {

    public static UniaoResponse de(Uniao u) {
        return new UniaoResponse(u.id, PessoaResumo.de(u.pessoaA), PessoaResumo.de(u.pessoaB), u.tipo,
                u.dataInicio, u.dataFim, u.motivoFim, u.observacao);
    }
}
