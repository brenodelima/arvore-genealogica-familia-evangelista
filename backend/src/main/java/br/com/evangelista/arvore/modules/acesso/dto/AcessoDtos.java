package br.com.evangelista.arvore.modules.acesso.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import br.com.evangelista.arvore.modules.acesso.domain.Acesso;

public final class AcessoDtos {

    private AcessoDtos() {
    }

    public record RegistrarAcessoRequest(
            @NotNull @Pattern(regexp = "^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$") String navegadorId) {
    }

    /** Visitas de um período e de quantos aparelhos (navegadores) diferentes elas vieram. */
    public record Contagem(long visitas, long aparelhos) {
    }

    public record VisitasDoDia(LocalDate dia, long visitas) {
    }

    /** Quem tem conta no site. Sem visitas = só entrou antes de o registro de acessos existir. */
    public record PessoaQueAcessou(
            Long usuarioId,
            String nome,
            String email,
            String telefone,
            boolean admin,
            Long pessoaId,
            LocalDateTime primeiroAcesso,
            LocalDateTime ultimoAcesso,
            String ultimoLocal,
            long visitas,
            long paginas) {
    }

    /** Visitas por tipo de aparelho: "Celular", "Computador" ou "Tablet". */
    public record VisitasPorAparelho(String dispositivo, long trintaDias, long total) {
    }

    /** Combinação de lugar que já apareceu nos acessos, para montar os filtros. */
    public record LocalConhecido(String pais, String estado, String cidade) {
    }

    /** Filtros da lista de visitas; os vazios (null) não filtram. "ate" inclui o dia inteiro. */
    public record FiltroVisitas(
            Long usuarioId,
            /* true = só com login, false = só visitantes sem login */
            Boolean comLogin,
            String pais,
            String estado,
            String cidade,
            /* o IP inteiro ou só um pedaço */
            String ip,
            String dispositivo,
            LocalDate de,
            LocalDate ate) {
    }

    /** registradoDesde: primeira visita gravada (null se ainda não há nenhuma). */
    public record ResumoAcessos(
            LocalDateTime registradoDesde,
            Contagem hoje,
            Contagem seteDias,
            Contagem trintaDias,
            Contagem total,
            List<VisitasDoDia> porDia,
            List<VisitasPorAparelho> porAparelho,
            List<PessoaQueAcessou> pessoas,
            List<LocalConhecido> locais) {
    }

    /** nome null = visitante sem login. */
    public record VisitaResponse(
            Long id,
            String nome,
            LocalDateTime inicio,
            LocalDateTime ultimaAtividade,
            int paginas,
            String dispositivo,
            String sistema,
            String navegador,
            String ip,
            String local) {

        public static VisitaResponse de(Acesso a) {
            String nome = a.usuario == null ? null
                    : a.usuario.nomeCompleto != null ? a.usuario.nomeCompleto
                    : a.usuario.email != null ? a.usuario.email : "Usuário " + a.usuario.id;
            return new VisitaResponse(a.id, nome, a.inicio, a.ultimaAtividade, a.paginas,
                    a.dispositivo, a.sistema, a.navegador, a.ip, a.local());
        }
    }

    public record PaginaVisitas(List<VisitaResponse> visitas, long total, boolean temMais) {
    }
}
