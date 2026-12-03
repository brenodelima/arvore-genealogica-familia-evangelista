package br.com.evangelista.arvore.modules.painel.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import br.com.evangelista.arvore.modules.foto.dto.FotoResponse;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResumo;

public final class PainelDtos {

    private PainelDtos() {
    }

    /** Tudo o que a página inicial mostra. */
    public record PainelResponse(
            long totalPessoas,
            long totalFotos,
            int geracoes,
            /* por onde a prévia da árvore começa */
            PessoaResumo raiz,
            List<NovoMembro> novosMembros,
            List<EventoLinhaDoTempo> linhaDoTempo,
            List<FotoResponse> memorias) {
    }

    /** Familiar cadastrado recentemente, com uma frase de parentesco ("Filho de Carlos"). */
    public record NovoMembro(PessoaResumo pessoa, String parentesco, LocalDateTime cadastradoEm, long fotos) {
    }

    public enum TipoEvento {
        NASCIMENTO, FALECIMENTO, UNIAO
    }

    public record EventoLinhaDoTempo(
            TipoEvento tipo,
            LocalDate data,
            String titulo,
            Long pessoaId,
            Long outraPessoaId) {
    }
}
