package br.com.evangelista.arvore.modules.parentesco.dto;

import java.util.List;

import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResumo;

/** Como duas pessoas são parentes. Lista vazia: não há parentesco cadastrado entre elas. */
public record ParentescoResponse(PessoaResumo a, PessoaResumo b, List<Vinculo> vinculos) {

    /**
     * Um jeito de serem parentes (com casamentos dentro da família pode haver mais de um).
     *
     * @param natureza  SANGUE ou CASAMENTO
     * @param titulo    o que a primeira pessoa é da segunda, ex.: "Primo de primeiro grau"
     * @param frase     a explicação completa em uma frase
     * @param lados     ex.: "por parte do pai de Breno"
     * @param ancestrais ancestrais em comum
     * @param caminhoA  da primeira pessoa até o ancestral em comum
     * @param caminhoB  da segunda pessoa até o ancestral em comum
     * @param via       quem liga as duas pelo casamento
     */
    public record Vinculo(String natureza, String titulo, String frase, List<String> lados,
            List<PessoaResumo> ancestrais, List<PessoaResumo> caminhoA, List<PessoaResumo> caminhoB, PessoaResumo via) {
    }
}
