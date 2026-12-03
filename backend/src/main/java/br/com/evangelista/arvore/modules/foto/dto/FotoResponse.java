package br.com.evangelista.arvore.modules.foto.dto;

import java.time.LocalDateTime;

import br.com.evangelista.arvore.modules.foto.domain.Foto;

public record FotoResponse(
        Long id,
        Long pessoaId,
        String pessoaNome,
        String legenda,
        boolean aprovada,
        String enviadaPor,
        LocalDateTime criadoEm) {

    public static FotoResponse de(Foto f) {
        return new FotoResponse(f.id, f.pessoa.id, f.pessoa.nomeCompleto, f.legenda, f.aprovada,
                f.enviadaPor == null ? null : f.enviadaPor.nomeCompleto, f.criadoEm);
    }
}
