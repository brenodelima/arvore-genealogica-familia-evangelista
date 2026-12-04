package br.com.evangelista.arvore.modules.pessoa.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.pessoa.domain.Sexo;

/** Todos os dados de uma pessoa. */
public record PessoaResponse(
        Long id,
        String nomeCompleto,
        String apelido,
        Sexo sexo,
        LocalDate dataNascimento,
        String localNascimento,
        boolean falecido,
        LocalDate dataFalecimento,
        String localFalecimento,
        String telefone,
        String biografia,
        Long paiId,
        Long maeId,
        LocalDateTime atualizadoEm) {

    public static PessoaResponse de(Pessoa p) {
        return new PessoaResponse(p.id, p.nomeCompleto, p.apelido, p.sexo, p.dataNascimento, p.localNascimento,
                p.falecido, p.dataFalecimento, p.localFalecimento, p.telefone, p.biografia,
                p.pai == null ? null : p.pai.id,
                p.mae == null ? null : p.mae.id,
                p.atualizadoEm);
    }

    /** Para visitantes (sem login ou sem aprovação): o telefone não aparece. */
    public PessoaResponse semTelefone() {
        return new PessoaResponse(id, nomeCompleto, apelido, sexo, dataNascimento, localNascimento, falecido,
                dataFalecimento, localFalecimento, null, biografia, paiId, maeId, atualizadoEm);
    }
}
