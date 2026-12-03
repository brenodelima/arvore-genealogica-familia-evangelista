package br.com.evangelista.arvore.core.exception;

import java.util.stream.Collectors;

import jakarta.validation.ConstraintViolationException;
import jakarta.ws.rs.core.Response;

import org.jboss.resteasy.reactive.RestResponse;
import org.jboss.resteasy.reactive.server.ServerExceptionMapper;

/** Converte as exceções da aplicação em respostas JSON no formato {@code {"mensagem": "..."}}. */
public class TratadorDeErros {

    public record ErroResposta(String mensagem) {
    }

    @ServerExceptionMapper
    public RestResponse<ErroResposta> negocio(NegocioException e) {
        return RestResponse.status(Response.Status.BAD_REQUEST, new ErroResposta(e.getMessage()));
    }

    @ServerExceptionMapper
    public RestResponse<ErroResposta> naoEncontrado(NaoEncontradoException e) {
        return RestResponse.status(Response.Status.NOT_FOUND, new ErroResposta(e.getMessage()));
    }

    @ServerExceptionMapper
    public RestResponse<ErroResposta> acessoNegado(AcessoNegadoException e) {
        return RestResponse.status(Response.Status.FORBIDDEN, new ErroResposta(e.getMessage()));
    }

    /** Validações feitas pelo próprio serviço (ex.: dados de uma solicitação). */
    @ServerExceptionMapper
    public RestResponse<ErroResposta> validacao(ConstraintViolationException e) {
        String mensagem = e.getConstraintViolations().stream()
                .map(v -> v.getMessage())
                .distinct()
                .collect(Collectors.joining("; "));
        return RestResponse.status(Response.Status.BAD_REQUEST, new ErroResposta(mensagem));
    }
}
