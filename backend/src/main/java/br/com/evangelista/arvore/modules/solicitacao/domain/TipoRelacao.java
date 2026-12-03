package br.com.evangelista.arvore.modules.solicitacao.domain;

/** Como uma pessoa se liga a outra: "[sujeito] é PAI_DE / MAE_DE / FILHO_DE / PARCEIRO_DE [pessoa]". */
public enum TipoRelacao {
    PAI_DE,
    MAE_DE,
    FILHO_DE,
    /** Casamento, união, namoro ou relacionamento eventual (inclusive os que só geraram filhos). */
    PARCEIRO_DE
}
