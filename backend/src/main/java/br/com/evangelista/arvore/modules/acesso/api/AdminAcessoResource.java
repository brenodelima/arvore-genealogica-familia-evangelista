package br.com.evangelista.arvore.modules.acesso.api;

import java.time.LocalDate;

import jakarta.inject.Inject;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import br.com.evangelista.arvore.modules.acesso.business.AcessoService;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.FiltroVisitas;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.PaginaVisitas;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.ResumoAcessos;
import io.quarkus.security.Authenticated;

/** Acessos ao site, só para o administrador (o serviço confere o perfil). */
@Path("/api/admin/acessos")
@Authenticated
@Produces(MediaType.APPLICATION_JSON)
public class AdminAcessoResource {

    @Inject
    AcessoService acessoService;

    @GET
    public ResumoAcessos resumo() {
        return acessoService.resumo();
    }

    @GET
    @Path("/visitas")
    public PaginaVisitas visitas(
            @QueryParam("usuario") Long usuarioId,
            @QueryParam("comLogin") Boolean comLogin,
            @QueryParam("pais") String pais,
            @QueryParam("estado") String estado,
            @QueryParam("cidade") String cidade,
            @QueryParam("ip") String ip,
            @QueryParam("dispositivo") String dispositivo,
            @QueryParam("de") LocalDate de,
            @QueryParam("ate") LocalDate ate,
            @QueryParam("pagina") @DefaultValue("0") int pagina) {
        return acessoService.visitas(
                new FiltroVisitas(usuarioId, comLogin, pais, estado, cidade, ip, dispositivo, de, ate), pagina);
    }
}
