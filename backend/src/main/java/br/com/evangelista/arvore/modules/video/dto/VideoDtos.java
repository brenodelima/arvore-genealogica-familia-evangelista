package br.com.evangelista.arvore.modules.video.dto;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResumo;
import br.com.evangelista.arvore.modules.video.domain.Video;

public final class VideoDtos {

    private VideoDtos() {
    }

    /** O que o administrador informa: o link do YouTube, título, descrição e quem aparece. */
    public record VideoDados(
            @NotBlank(message = "Informe o link do vídeo no YouTube.") @Size(max = 500) String link,
            @NotBlank(message = "Informe o título do vídeo.") @Size(max = 200) String titulo,
            @Size(max = 4000, message = "A descrição pode ter até 4000 caracteres.") String descricao,
            List<Long> pessoaIds) {
    }

    public record VideoResponse(
            Long id,
            String youtubeId,
            String titulo,
            String descricao,
            List<PessoaResumo> pessoas,
            LocalDateTime criadoEm) {

        public static VideoResponse de(Video v) {
            List<PessoaResumo> pessoas = v.pessoas.stream()
                    .sorted(Comparator.comparing(p -> p.nomeCompleto))
                    .map(PessoaResumo::de)
                    .toList();
            return new VideoResponse(v.id, v.youtubeId, v.titulo, v.descricao, pessoas, v.criadoEm);
        }
    }
}
