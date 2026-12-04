package br.com.evangelista.arvore.modules.painel.api;

import java.util.List;

import jakarta.inject.Inject;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import br.com.evangelista.arvore.modules.painel.business.PainelService;
import br.com.evangelista.arvore.modules.painel.dto.PainelDtos.EventoLinhaDoTempo;
import br.com.evangelista.arvore.modules.painel.dto.PainelDtos.PainelResponse;
import jakarta.annotation.security.PermitAll;

@Path("/api")
@PermitAll
@Produces(MediaType.APPLICATION_JSON)
public class PainelResource {

    @Inject
    PainelService painelService;

    /** Dados da página inicial. */
    @GET
    @Path("/painel")
    public PainelResponse painel() {
        return painelService.painel();
    }

    /** Linha do tempo completa da família. */
    @GET
    @Path("/linha-do-tempo")
    public List<EventoLinhaDoTempo> linhaDoTempo(@QueryParam("ordem") @DefaultValue("recentes") String ordem) {
        return painelService.linhaDoTempo(!"antigos".equals(ordem));
    }
}
