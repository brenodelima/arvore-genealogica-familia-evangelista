package br.com.evangelista.arvore.modules.pessoa.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import br.com.evangelista.arvore.modules.pessoa.domain.Sexo;

/** Dados de um familiar, usados para cadastrar, sugerir alteração ou editar. */
public record PessoaDados(
        @NotBlank(message = "Informe o nome completo do familiar.")
        @Size(max = 200, message = "O nome pode ter no máximo 200 caracteres.")
        String nomeCompleto,
        @Size(max = 300, message = "Os apelidos podem ter no máximo 300 caracteres no total.")
        String apelido,
        Sexo sexo,
        LocalDate dataNascimento,
        @Size(max = 200) String localNascimento,
        Boolean falecido,
        LocalDate dataFalecimento,
        @Size(max = 200) String localFalecimento,
        @Size(max = 30) String telefone,
        @Size(max = 4000, message = "A história pode ter no máximo 4000 caracteres.")
        String biografia,
        Long paiId,
        Long maeId) {
}
