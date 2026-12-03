package br.com.evangelista.arvore.modules.uniao.api;

import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

import br.com.evangelista.arvore.core.security.UsuarioLogado;
import br.com.evangelista.arvore.modules.uniao.business.UniaoService;
import br.com.evangelista.arvore.modules.uniao.dto.UniaoDados;
import br.com.evangelista.arvore.modules.uniao.dto.UniaoResponse;
import io.quarkus.security.Authenticated;

/** Manutenção direta dos relacionamentos (administrador). Membros usam solicitações. */
@Path("/api/unioes")
@Authenticated
@Transactional
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class UniaoResource {

    @Inject
    UsuarioLogado usuarioLogado;

    @Inject
    UniaoService uniaoService;

    @GET
    @Path("/{id}")
    public UniaoResponse obter(@PathParam("id") Long id) {
        usuarioLogado.exigirAprovado();
        return UniaoResponse.de(uniaoService.obter(id));
    }

    @POST
    public UniaoResponse criar(@Valid UniaoDados dados) {
        usuarioLogado.exigirAdmin();
        return UniaoResponse.de(uniaoService.criar(dados));
    }

    @PUT
    @Path("/{id}")
    public UniaoResponse atualizar(@PathParam("id") Long id, @Valid UniaoDados dados) {
        usuarioLogado.exigirAdmin();
        return UniaoResponse.de(uniaoService.atualizar(id, dados));
    }

    @DELETE
    @Path("/{id}")
    public void excluir(@PathParam("id") Long id) {
        usuarioLogado.exigirAdmin();
        uniaoService.excluir(id);
    }
}
