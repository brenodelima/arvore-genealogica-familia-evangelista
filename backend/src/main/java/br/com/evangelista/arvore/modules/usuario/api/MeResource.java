package br.com.evangelista.arvore.modules.usuario.api;

import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

import br.com.evangelista.arvore.modules.usuario.business.UsuarioService;
import br.com.evangelista.arvore.modules.usuario.dto.UsuarioDtos.CompletarCadastroRequest;
import br.com.evangelista.arvore.modules.usuario.dto.UsuarioDtos.UsuarioResponse;
import io.quarkus.security.Authenticated;

/** O próprio usuário: situação do cadastro e preenchimento dos dados obrigatórios. */
@Path("/api/me")
@Authenticated
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class MeResource {

    @Inject
    UsuarioService usuarioService;

    @GET
    public UsuarioResponse eu() {
        return usuarioService.eu();
    }

    @PUT
    public UsuarioResponse completarCadastro(@Valid CompletarCadastroRequest req) {
        return usuarioService.completarCadastro(req);
    }
}
