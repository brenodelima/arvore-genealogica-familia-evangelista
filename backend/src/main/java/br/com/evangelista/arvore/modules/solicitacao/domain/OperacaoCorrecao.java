package br.com.evangelista.arvore.modules.solicitacao.domain;

/** O que uma correção de vínculo faz (ver {@code CorrecaoVinculoDados}). */
public enum OperacaoCorrecao {
    /** Troca o pai da pessoa por outra pessoa (outroId), ou remove o pai (outroId vazio). */
    TROCAR_PAI,
    /** Troca a mãe da pessoa por outra pessoa (outroId), ou remove a mãe (outroId vazio). */
    TROCAR_MAE,
    /** A pessoa (pessoaId) não é filha de outroId: tira outroId de pai/mãe dela. */
    REMOVER_FILHO,
    /** Apaga o relacionamento (uniaoId); os filhos continuam ligados aos pais. */
    REMOVER_RELACIONAMENTO,
    /** Muda o tipo do relacionamento (uniaoId) para tipoUniao. */
    MUDAR_TIPO_RELACIONAMENTO,
    /** A foto (fotoId) foi posta na pessoa errada: passa para outroId. */
    MOVER_FOTO
}
