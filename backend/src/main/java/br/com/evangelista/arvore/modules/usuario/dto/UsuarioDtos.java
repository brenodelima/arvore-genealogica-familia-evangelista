package br.com.evangelista.arvore.modules.usuario.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import br.com.evangelista.arvore.modules.foto.domain.Foto;
import br.com.evangelista.arvore.modules.usuario.domain.PerfilUsuario;
import br.com.evangelista.arvore.modules.usuario.domain.StatusUsuario;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;

public final class UsuarioDtos {

    private UsuarioDtos() {
    }

    /** Dados obrigatórios de quem entra no sistema. */
    public record CompletarCadastroRequest(
            @NotBlank(message = "Informe seu nome completo.")
            @Size(max = 200, message = "O nome pode ter no máximo 200 caracteres.")
            @Pattern(regexp = "^\\s*\\S{2,}(\\s+\\S+)+\\s*$", message = "Informe o nome completo (nome e sobrenome).")
            String nomeCompleto,
            @NotNull(message = "Informe sua data de nascimento.")
            @Past(message = "A data de nascimento deve estar no passado.")
            LocalDate dataNascimento,
            @NotBlank(message = "Informe seu telefone.")
            @Pattern(regexp = "^\\+?[0-9()\\-.\\s]{10,20}$", message = "Telefone inválido. Use DDD + número, ex.: (11) 98765-4321.")
            String telefone,
            @Size(max = 500, message = "O parentesco pode ter no máximo 500 caracteres.")
            String parentescoInformado) {
    }

    public record AprovarUsuarioRequest(Long pessoaId) {
    }

    public record RejeitarUsuarioRequest(@Size(max = 500) String motivo) {
    }

    public record VincularPessoaRequest(Long pessoaId) {
    }

    public record UsuarioResponse(
            Long id,
            String email,
            String nomeCompleto,
            LocalDate dataNascimento,
            String telefone,
            String parentescoInformado,
            PerfilUsuario perfil,
            StatusUsuario status,
            boolean admin,
            Long pessoaId,
            String pessoaNome,
            /* foto da pessoa que o usuário é na árvore (para o avatar) */
            Long pessoaFotoId,
            String motivoRejeicao,
            LocalDateTime criadoEm,
            LocalDateTime analisadoEm) {

        public static UsuarioResponse de(Usuario u) {
            return new UsuarioResponse(u.id, u.email, u.nomeCompleto, u.dataNascimento, u.telefone,
                    u.parentescoInformado, u.perfil, u.status, u.ehAdmin(),
                    u.pessoa == null ? null : u.pessoa.id,
                    u.pessoa == null ? null : u.pessoa.nomeCompleto,
                    u.pessoa == null ? null : Foto.primeiraAprovadaDe(u.pessoa.id),
                    u.motivoRejeicao, u.criadoEm, u.analisadoEm);
        }
    }

    /** Contadores para o painel do administrador. */
    public record PendenciasResponse(long usuarios, long solicitacoes, long fotos) {
    }
}
