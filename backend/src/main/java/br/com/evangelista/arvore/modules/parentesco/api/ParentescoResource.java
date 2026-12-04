package br.com.evangelista.arvore.modules.parentesco.api;

import jakarta.annotation.security.PermitAll;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import br.com.evangelista.arvore.modules.parentesco.business.ParentescoService;
import br.com.evangelista.arvore.modules.parentesco.dto.ParentescoResponse;

/** Descobrir parentesco: qualquer pessoa, mesmo sem login, pode consultar. */
@Path("/api/parentesco")
@PermitAll
@Produces(MediaType.APPLICATION_JSON)
public class ParentescoResource {

    @Inject
    ParentescoService parentescoService;

    @GET
    public ParentescoResponse descobrir(@QueryParam("a") Long a, @QueryParam("b") Long b) {
        return parentescoService.descobrir(a, b);
    }
}
