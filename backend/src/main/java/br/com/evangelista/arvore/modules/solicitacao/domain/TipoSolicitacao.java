package br.com.evangelista.arvore.modules.solicitacao.domain;

public enum TipoSolicitacao {
    /**
     * Cadastrar um familiar novo, opcionalmente já ligado a alguém (pai de, filho de, parceiro de...).
     * De membro aprovado entra direto na árvore: só acrescenta, nunca troca o que já está cadastrado.
     */
    NOVA_PESSOA,
    /** Informações extras/correções sobre alguém já cadastrado. */
    ALTERACAO_PESSOA,
    /** Ligar duas pessoas já cadastradas (pai/mãe/filho/relacionamento). */
    NOVO_VINCULO,
    /** Pedido de membro para excluir um familiar (só o administrador exclui). */
    EXCLUSAO_PESSOA,
    /** Corrigir um vínculo cadastrado errado: trocar/remover pai ou mãe, tirar um filho, remover ou mudar um relacionamento. */
    CORRECAO_VINCULO
}
