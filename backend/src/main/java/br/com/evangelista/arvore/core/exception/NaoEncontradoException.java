package br.com.evangelista.arvore.core.exception;

/** Registro inexistente: vira HTTP 404. */
public class NaoEncontradoException extends RuntimeException {

    public NaoEncontradoException(String mensagem) {
        super(mensagem);
    }
}
