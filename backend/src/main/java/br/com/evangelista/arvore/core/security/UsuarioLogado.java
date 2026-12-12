package br.com.evangelista.arvore.core.security;

import java.util.Arrays;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import jakarta.enterprise.context.RequestScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.eclipse.microprofile.jwt.JsonWebToken;

import br.com.evangelista.arvore.core.exception.AcessoNegadoException;
import br.com.evangelista.arvore.modules.usuario.domain.PerfilUsuario;
import br.com.evangelista.arvore.modules.usuario.domain.StatusUsuario;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;
import io.quarkus.security.identity.SecurityIdentity;

/**
 * O usuário da requisição atual. No primeiro acesso cria o registro local a partir do token
 * do Keycloak; é administrador quem tem o papel "admin" no Keycloak ou está em arvore.admin.emails.
 */
@RequestScoped
public class UsuarioLogado {

    @Inject
    SecurityIdentity identidade;

    /** Vazio (ou ausente) = ninguém vira administrador pelo e-mail, só pelo papel "admin". */
    @ConfigProperty(name = "arvore.admin.emails")
    Optional<String> emailsAdministradores;

    private Long usuarioId;

    /** Usuário local (cria no primeiro acesso). */
    @Transactional
    public Usuario usuario() {
        if (usuarioId != null) {
            return Usuario.findById(usuarioId);
        }
        if (identidade == null || identidade.isAnonymous()) {
            throw new AcessoNegadoException("Faça login para continuar.");
        }
        String keycloakId = claim("sub").orElse(identidade.getPrincipal().getName());
        Usuario usuario = Usuario.porKeycloakId(keycloakId).orElseGet(() -> novoUsuario(keycloakId));

        claim("email").ifPresent(email -> usuario.email = email);
        if (ehAdministradorConfigurado(usuario.email) && !usuario.ehAdmin()) {
            usuario.perfil = PerfilUsuario.ADMIN;
            if (usuario.status != StatusUsuario.CADASTRO_INCOMPLETO) {
                usuario.status = StatusUsuario.APROVADO;
            }
        }
        usuarioId = usuario.id;
        return usuario;
    }

    /**
     * Para as telas de visualização, abertas a todos: o usuário se estiver logado e aprovado;
     * null para visitantes (sem login) e para quem ainda não foi aprovado, que veem como visitante.
     */
    public Usuario aprovadoOuVisitante() {
        if (identidade == null || identidade.isAnonymous()) {
            return null;
        }
        Usuario usuario = usuario();
        return usuario.status == StatusUsuario.APROVADO ? usuario : null;
    }

    /**
     * Quem está logado, em qualquer situação de cadastro; null para visitantes. Não cria o registro
     * local: no primeiro acesso quem cria é o /api/me.
     */
    public Usuario cadastradoOuNulo() {
        if (identidade == null || identidade.isAnonymous()) {
            return null;
        }
        return Usuario.porKeycloakId(claim("sub").orElse(identidade.getPrincipal().getName())).orElse(null);
    }

    /** Só segue se o cadastro do usuário já foi aprovado. */
    public Usuario exigirAprovado() {
        Usuario usuario = usuario();
        if (usuario.status != StatusUsuario.APROVADO) {
            throw new AcessoNegadoException(switch (usuario.status) {
                case CADASTRO_INCOMPLETO -> "Complete seu cadastro (nome completo, data de nascimento e telefone) para continuar.";
                case AGUARDANDO_APROVACAO -> "Seu cadastro está aguardando a aprovação do administrador.";
                default -> "Seu cadastro não foi aprovado.";
            });
        }
        return usuario;
    }

    public Usuario exigirAdmin() {
        Usuario usuario = exigirAprovado();
        if (!usuario.ehAdmin()) {
            throw new AcessoNegadoException("Somente o administrador pode fazer isso.");
        }
        return usuario;
    }

    private Usuario novoUsuario(String keycloakId) {
        Usuario usuario = new Usuario();
        usuario.keycloakId = keycloakId;
        usuario.nomeCompleto = claim("name").orElse(null);
        usuario.perfil = PerfilUsuario.MEMBRO;
        usuario.status = StatusUsuario.CADASTRO_INCOMPLETO;
        usuario.persist();
        return usuario;
    }

    private boolean ehAdministradorConfigurado(String email) {
        if (identidade.hasRole("admin")) {
            return true;
        }
        if (email == null) {
            return false;
        }
        Set<String> emails = Arrays.stream(emailsAdministradores.orElse("").split(","))
                .map(String::trim)
                .map(String::toLowerCase)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toSet());
        return emails.contains(email.toLowerCase());
    }

    private Optional<String> claim(String nome) {
        if (identidade.getPrincipal() instanceof JsonWebToken token) {
            Object valor = token.getClaim(nome);
            if (valor != null && !valor.toString().isBlank()) {
                return Optional.of(valor.toString());
            }
        }
        return Optional.empty();
    }
}
