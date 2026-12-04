package br.com.evangelista.arvore.modules.foto.api;

import java.util.List;

import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import br.com.evangelista.arvore.core.security.UsuarioLogado;
import br.com.evangelista.arvore.modules.foto.business.FotoService;
import br.com.evangelista.arvore.modules.foto.business.FotoService.ArquivoFoto;
import br.com.evangelista.arvore.modules.foto.dto.FotoResponse;
import io.quarkus.security.Authenticated;
import jakarta.annotation.security.PermitAll;

@Path("/api/fotos")
@Authenticated
@Transactional
public class FotoResource {

    @Inject
    UsuarioLogado usuarioLogado;

    @Inject
    FotoService fotoService;

    /** A imagem em si. O site busca com o token e mostra como blob. */
    @GET
    @PermitAll
    @Path("/{id}/arquivo")
    public Response arquivo(@PathParam("id") Long id) {
        var usuario = usuarioLogado.aprovadoOuVisitante();
        ArquivoFoto arquivo = fotoService.arquivo(id, usuario);
        return Response.ok(arquivo.caminho().toFile(), arquivo.contentType())
                .header("Cache-Control", "private, max-age=86400")
                .build();
    }

    @GET
    @Path("/pendentes")
    @Produces(MediaType.APPLICATION_JSON)
    public List<FotoResponse> pendentes() {
        usuarioLogado.exigirAdmin();
        return fotoService.pendentes();
    }

    @POST
    @Path("/{id}/aprovar")
    @Produces(MediaType.APPLICATION_JSON)
    public FotoResponse aprovar(@PathParam("id") Long id) {
        usuarioLogado.exigirAdmin();
        return fotoService.aprovar(id);
    }

    @DELETE
    @Path("/{id}")
    public void excluir(@PathParam("id") Long id) {
        var usuario = usuarioLogado.exigirAprovado();
        fotoService.excluir(id, usuario);
    }
}
