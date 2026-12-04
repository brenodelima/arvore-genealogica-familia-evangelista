package br.com.evangelista.arvore.modules.pessoa.api;

import java.util.List;

import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import org.jboss.resteasy.reactive.RestForm;
import org.jboss.resteasy.reactive.multipart.FileUpload;

import br.com.evangelista.arvore.core.exception.NegocioException;
import br.com.evangelista.arvore.core.security.UsuarioLogado;
import br.com.evangelista.arvore.modules.foto.business.FotoService;
import br.com.evangelista.arvore.modules.foto.dto.FotoResponse;
import br.com.evangelista.arvore.modules.pessoa.business.ArvoreService;
import br.com.evangelista.arvore.modules.pessoa.business.PessoaService;
import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.pessoa.dto.ArvoreDtos.ArvoreResponse;
import br.com.evangelista.arvore.modules.pessoa.dto.ArvoreDtos.PessoaDetalhe;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaDados;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResponse;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResumo;
import io.quarkus.security.Authenticated;
import jakarta.annotation.security.PermitAll;

@Path("/api/pessoas")
@Authenticated
@Transactional
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class PessoaResource {

    @Inject
    UsuarioLogado usuarioLogado;

    @Inject
    PessoaService pessoaService;

    @Inject
    ArvoreService arvoreService;

    @Inject
    FotoService fotoService;

    /** Busca por nome ou apelido (sem termo: os primeiros 50 em ordem alfabética). */
    @PermitAll
    @GET
    public List<PessoaResumo> buscar(@QueryParam("busca") String busca, @QueryParam("limite") Integer limite) {
        usuarioLogado.aprovadoOuVisitante();
        int max = limite == null ? 50 : Math.max(1, Math.min(limite, 2000));
        return pessoaService.buscar(busca, max).stream().map(PessoaResumo::de).toList();
    }

    /** Por onde começar a árvore (a pessoa do usuário ou o antepassado mais antigo). 204 se a árvore está vazia. */
    @PermitAll
    @GET
    @Path("/inicial")
    public Response inicial() {
        var usuario = usuarioLogado.aprovadoOuVisitante();
        Pessoa pessoa = usuario == null ? pessoaService.raizDaFamilia() : pessoaService.inicial(usuario);
        return pessoa == null ? Response.noContent().build() : Response.ok(PessoaResumo.de(pessoa)).build();
    }

    /** O topo da família (antepassado mais antigo), onde a árvore começa. 204 se a árvore está vazia. */
    @PermitAll
    @GET
    @Path("/raiz")
    public Response raiz() {
        usuarioLogado.aprovadoOuVisitante();
        Pessoa pessoa = pessoaService.raizDaFamilia();
        return pessoa == null ? Response.noContent().build() : Response.ok(PessoaResumo.de(pessoa)).build();
    }

    @PermitAll
    @GET
    @Path("/{id}")
    public PessoaDetalhe detalhe(@PathParam("id") Long id) {
        var usuario = usuarioLogado.aprovadoOuVisitante();
        return arvoreService.detalhe(id, usuario);
    }

    @PermitAll
    @GET
    @Path("/{id}/arvore")
    public ArvoreResponse arvore(@PathParam("id") Long id,
            @QueryParam("acima") @DefaultValue("3") int acima,
            @QueryParam("abaixo") @DefaultValue("3") int abaixo) {
        usuarioLogado.aprovadoOuVisitante();
        return arvoreService.montar(id, acima, abaixo);
    }

    /** Edição direta (administrador). Membros usam uma solicitação ALTERACAO_PESSOA. */
    @PUT
    @Path("/{id}")
    public PessoaResponse atualizar(@PathParam("id") Long id, @Valid PessoaDados dados) {
        usuarioLogado.exigirAdmin();
        return PessoaResponse.de(pessoaService.atualizar(id, dados));
    }

    @DELETE
    @Path("/{id}")
    public void excluir(@PathParam("id") Long id) {
        usuarioLogado.exigirAdmin();
        pessoaService.excluir(id);
    }

    @PermitAll
    @GET
    @Path("/{id}/fotos")
    public List<FotoResponse> fotos(@PathParam("id") Long id) {
        var usuario = usuarioLogado.aprovadoOuVisitante();
        return fotoService.listar(id, usuario);
    }

    /** Envia uma foto (máx. 2 por pessoa). Do administrador já entra aprovada. */
    @POST
    @Path("/{id}/fotos")
    @Consumes(MediaType.MULTIPART_FORM_DATA)
    public FotoResponse enviarFoto(@PathParam("id") Long id,
            @RestForm("arquivo") FileUpload arquivo,
            @RestForm("legenda") String legenda) {
        var usuario = usuarioLogado.exigirAprovado();
        if (arquivo == null) {
            throw new NegocioException("Selecione uma foto.");
        }
        return fotoService.enviar(id, arquivo.uploadedFile(), arquivo.size(), legenda, usuario);
    }
}
