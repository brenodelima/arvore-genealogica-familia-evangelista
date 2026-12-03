package br.com.evangelista.arvore.core.exception;

/** Usuário logado sem permissão para a ação (não aprovado ou não administrador): HTTP 403. */
public class AcessoNegadoException extends RuntimeException {

    public AcessoNegadoException(String mensagem) {
        super(mensagem);
    }
}
