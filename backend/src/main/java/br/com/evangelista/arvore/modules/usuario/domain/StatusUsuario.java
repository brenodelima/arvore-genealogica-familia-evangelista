package br.com.evangelista.arvore.modules.usuario.domain;

public enum StatusUsuario {
    /** Entrou pela primeira vez e ainda não informou nome completo, nascimento e telefone. */
    CADASTRO_INCOMPLETO,
    /** Preencheu os dados obrigatórios; aguarda o administrador. */
    AGUARDANDO_APROVACAO,
    APROVADO,
    REJEITADO
}
