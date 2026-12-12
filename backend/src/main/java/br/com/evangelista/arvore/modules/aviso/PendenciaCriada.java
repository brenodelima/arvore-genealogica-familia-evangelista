package br.com.evangelista.arvore.modules.aviso;

/** Algo passou a esperar a aprovação do administrador. */
public enum PendenciaCriada {
    CADASTRO("Um novo cadastro está esperando a sua aprovação."),
    SOLICITACAO("Uma solicitação de mudança na árvore está esperando a sua aprovação."),
    FOTO("Uma foto nova está esperando a sua aprovação.");

    /** Sem nomes nem dados da família: a mensagem passa por um serviço de terceiros. */
    final String texto;

    PendenciaCriada(String texto) {
        this.texto = texto;
    }
}
