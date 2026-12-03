package br.com.evangelista.arvore.modules.solicitacao.domain;

public enum TipoSolicitacao {
    /** Cadastrar um familiar novo, opcionalmente já ligado a alguém (pai de, filho de, parceiro de...). */
    NOVA_PESSOA,
    /** Informações extras/correções sobre alguém já cadastrado. */
    ALTERACAO_PESSOA,
    /** Ligar duas pessoas já cadastradas (pai/mãe/filho/relacionamento). */
    NOVO_VINCULO
}
