package br.com.evangelista.arvore.modules.pessoa.dto;

import java.time.LocalDate;

import br.com.evangelista.arvore.modules.foto.domain.Foto;
import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.pessoa.domain.Sexo;

/** O essencial de uma pessoa para mostrar num cartão da árvore. */
public record PessoaResumo(
        Long id,
        String nomeCompleto,
        String apelido,
        Sexo sexo,
        LocalDate dataNascimento,
        boolean falecido,
        LocalDate dataFalecimento,
        Long fotoId) {

    public static PessoaResumo de(Pessoa p) {
        if (p == null) {
            return null;
        }
        return new PessoaResumo(p.id, p.nomeCompleto, p.apelido, p.sexo, p.dataNascimento,
                p.falecido, p.dataFalecimento, Foto.primeiraAprovadaDe(p.id));
    }
}
