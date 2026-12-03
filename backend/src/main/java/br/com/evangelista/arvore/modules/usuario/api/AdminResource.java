package br.com.evangelista.arvore.modules.usuario.api;

import java.util.List;

import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import br.com.evangelista.arvore.modules.solicitacao.business.SolicitacaoService;
import br.com.evangelista.arvore.modules.solicitacao.domain.StatusSolicitacao;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.AnaliseRequest;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.SolicitacaoResponse;
import br.com.evangelista.arvore.modules.usuario.business.UsuarioService;
import br.com.evangelista.arvore.modules.usuario.domain.StatusUsuario;
import br.com.evangelista.arvore.modules.usuario.dto.UsuarioDtos.AprovarUsuarioRequest;
import br.com.evangelista.arvore.modules.usuario.dto.UsuarioDtos.PendenciasResponse;
import br.com.evangelista.arvore.modules.usuario.dto.UsuarioDtos.RejeitarUsuarioRequest;
import br.com.evangelista.arvore.modules.usuario.dto.UsuarioDtos.UsuarioResponse;
import br.com.evangelista.arvore.modules.usuario.dto.UsuarioDtos.VincularPessoaRequest;
import io.quarkus.security.Authenticated;

/** Painel do administrador: aprovação de novos usuários e das solicitações. Cada serviço confere o perfil. */
@Path("/api/admin")
@Authenticated
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class AdminResource {

    @Inject
    UsuarioService usuarioService;

    @Inject
    SolicitacaoService solicitacaoService;

    @GET
    @Path("/pendencias")
    public PendenciasResponse pendencias() {
        return usuarioService.pendencias();
    }

    @GET
    @Path("/usuarios")
    public List<UsuarioResponse> usuarios(@QueryParam("status") StatusUsuario status) {
        return usuarioService.listar(status);
    }

    @POST
    @Path("/usuarios/{id}/aprovar")
    public UsuarioResponse aprovarUsuario(@PathParam("id") Long id, AprovarUsuarioRequest req) {
        return usuarioService.aprovar(id, req == null ? null : req.pessoaId());
    }

    @POST
    @Path("/usuarios/{id}/rejeitar")
    public UsuarioResponse rejeitarUsuario(@PathParam("id") Long id, @Valid RejeitarUsuarioRequest req) {
        return usuarioService.rejeitar(id, req == null ? null : req.motivo());
    }

    @PUT
    @Path("/usuarios/{id}/pessoa")
    public UsuarioResponse vincularPessoa(@PathParam("id") Long id, VincularPessoaRequest req) {
        return usuarioService.vincularPessoa(id, req == null ? null : req.pessoaId());
    }

    @GET
    @Path("/solicitacoes")
    public List<SolicitacaoResponse> solicitacoes(@QueryParam("status") StatusSolicitacao status) {
        return solicitacaoService.listar(status);
    }

    @POST
    @Path("/solicitacoes/{id}/aprovar")
    public SolicitacaoResponse aprovarSolicitacao(@PathParam("id") Long id, @Valid AnaliseRequest req) {
        return solicitacaoService.aprovar(id, req == null ? null : req.resposta());
    }

    @POST
    @Path("/solicitacoes/{id}/rejeitar")
    public SolicitacaoResponse rejeitarSolicitacao(@PathParam("id") Long id, @Valid AnaliseRequest req) {
        return solicitacaoService.rejeitar(id, req == null ? null : req.resposta());
    }
}
