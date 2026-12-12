package br.com.evangelista.arvore.modules.acesso.api;

import jakarta.annotation.security.PermitAll;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.MediaType;

import br.com.evangelista.arvore.modules.acesso.business.AcessoService;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.RegistrarAcessoRequest;

/** O site avisa cada tela aberta, com ou sem login. */
@Path("/api/acessos")
@PermitAll
@Consumes(MediaType.APPLICATION_JSON)
public class AcessoResource {

    @Inject
    AcessoService acessoService;

    @POST
    public void registrar(@NotNull @Valid RegistrarAcessoRequest req, @HeaderParam("User-Agent") String userAgent) {
        acessoService.registrar(req.navegadorId(), userAgent);
    }
}
