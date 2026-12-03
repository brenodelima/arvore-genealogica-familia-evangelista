package br.com.evangelista.arvore.modules.usuario.domain;

public enum PerfilUsuario {
    /** Aprova cadastros e solicitações; altera a árvore diretamente. */
    ADMIN,
    /** Familiar: navega na árvore e envia solicitações para aprovação. */
    MEMBRO
}
