package br.com.evangelista.arvore.modules.video.api;

import java.util.List;

import jakarta.annotation.security.PermitAll;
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
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import br.com.evangelista.arvore.core.security.UsuarioLogado;
import br.com.evangelista.arvore.modules.video.business.VideoService;
import br.com.evangelista.arvore.modules.video.dto.VideoDtos.VideoDados;
import br.com.evangelista.arvore.modules.video.dto.VideoDtos.VideoResponse;
import io.quarkus.security.Authenticated;

/** Vídeos da família: todos podem assistir; só o administrador cadastra, altera e exclui. */
@Path("/api/videos")
@Authenticated
@Transactional
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class VideoResource {

    @Inject
    UsuarioLogado usuarioLogado;

    @Inject
    VideoService videoService;

    /** Todos os vídeos (mais novos primeiro) ou só os de um familiar (?pessoa=12). */
    @GET
    @PermitAll
    public List<VideoResponse> listar(@QueryParam("pessoa") Long pessoaId) {
        return videoService.listar(pessoaId);
    }

    @GET
    @PermitAll
    @Path("/{id}")
    public VideoResponse detalhe(@PathParam("id") Long id) {
        return videoService.detalhe(id);
    }

    @POST
    public VideoResponse criar(@Valid VideoDados dados) {
        usuarioLogado.exigirAdmin();
        return videoService.criar(dados);
    }

    @PUT
    @Path("/{id}")
    public VideoResponse atualizar(@PathParam("id") Long id, @Valid VideoDados dados) {
        usuarioLogado.exigirAdmin();
        return videoService.atualizar(id, dados);
    }

    @DELETE
    @Path("/{id}")
    public void excluir(@PathParam("id") Long id) {
        usuarioLogado.exigirAdmin();
        videoService.excluir(id);
    }
}
