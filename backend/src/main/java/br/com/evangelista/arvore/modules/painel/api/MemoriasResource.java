package br.com.evangelista.arvore.modules.painel.api;

import java.util.List;

import jakarta.annotation.security.PermitAll;
import jakarta.inject.Inject;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import br.com.evangelista.arvore.modules.foto.dto.FotoResponse;
import br.com.evangelista.arvore.modules.painel.business.PainelService;

/**
 * Galeria: fotos aprovadas de todos os familiares.
 * Fica numa classe própria: com o caminho "/api" + "/memorias", o "/api/me" (MeResource) capturava o endereço.
 */
@Path("/api/memorias")
@PermitAll
@Produces(MediaType.APPLICATION_JSON)
public class MemoriasResource {

    @Inject
    PainelService painelService;

    @GET
    public List<FotoResponse> memorias(@QueryParam("limite") @DefaultValue("200") int limite) {
        return painelService.memorias(Math.max(1, Math.min(500, limite)));
    }
}
