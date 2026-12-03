package br.com.evangelista.arvore.modules.solicitacao.api;

import java.util.List;

import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

import br.com.evangelista.arvore.modules.solicitacao.business.SolicitacaoService;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.SolicitacaoRequest;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.SolicitacaoResponse;
import io.quarkus.security.Authenticated;

/** Pedidos dos familiares: novo familiar, novo vínculo ou informações extras. */
@Path("/api/solicitacoes")
@Authenticated
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class SolicitacaoResource {

    @Inject
    SolicitacaoService solicitacaoService;

    @POST
    public SolicitacaoResponse criar(@Valid SolicitacaoRequest req) {
        return solicitacaoService.criar(req);
    }

    @GET
    @Path("/minhas")
    public List<SolicitacaoResponse> minhas() {
        return solicitacaoService.minhas();
    }
}
