package br.com.evangelista.arvore.modules.pessoa.domain;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;

/**
 * Um familiar. O pai e a mãe ficam registrados na própria pessoa; com isso uma pessoa
 * pode ter filhos com quantos parceiros forem necessários, e cada filho sabe exatamente
 * de qual relacionamento veio.
 */
@Entity
@Table(name = "pessoa")
public class Pessoa extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "nome_completo", nullable = false, length = 200)
    public String nomeCompleto;

    /** Um ou mais apelidos, separados por vírgula ("Zé, Zezinho"); o primeiro é o usado nos espaços pequenos. */
    @Column(name = "apelido", length = 300)
    public String apelido;

    /** Nome e apelidos sem acento e em minúsculas, só para a busca. Atualizado sozinho ao salvar. */
    @Column(name = "nome_busca", length = 600)
    public String nomeBusca;

    @Enumerated(EnumType.STRING)
    @Column(name = "sexo", nullable = false, length = 20)
    public Sexo sexo = Sexo.NAO_INFORMADO;

    @Column(name = "data_nascimento")
    public LocalDate dataNascimento;

    @Column(name = "local_nascimento", length = 200)
    public String localNascimento;

    @Column(name = "falecido", nullable = false)
    public boolean falecido;

    @Column(name = "data_falecimento")
    public LocalDate dataFalecimento;

    @Column(name = "local_falecimento", length = 200)
    public String localFalecimento;

    @Column(name = "telefone", length = 30)
    public String telefone;

    @Column(name = "biografia", length = 4000)
    public String biografia;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pai_id")
    public Pessoa pai;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mae_id")
    public Pessoa mae;

    @Column(name = "criado_em", nullable = false)
    public LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    public LocalDateTime atualizadoEm;

    @PrePersist
    void aoCriar() {
        criadoEm = LocalDateTime.now();
        atualizadoEm = criadoEm;
        nomeBusca = semAcento(nomeCompleto + " " + (apelido == null ? "" : apelido));
    }

    @PreUpdate
    void aoAlterar() {
        atualizadoEm = LocalDateTime.now();
        nomeBusca = semAcento(nomeCompleto + " " + (apelido == null ? "" : apelido));
    }

    /** "Zé de Nélson" → "ze de nelson". */
    public static String semAcento(String texto) {
        return Normalizer.normalize(texto, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase().trim();
    }

    /** Filhos desta pessoa (como pai ou como mãe), do mais velho para o mais novo. */
    public static List<Pessoa> filhosDe(Long pessoaId) {
        return list("pai.id = ?1 or mae.id = ?1 order by dataNascimento nulls last, nomeCompleto", pessoaId);
    }

    public static List<Pessoa> buscarPorNome(String termo, int limite) {
        String padrao = "%" + semAcento(termo).replaceAll("\\s+", " ") + "%";
        return find("nomeBusca like ?1 order by nomeCompleto", padrao)
                .page(0, limite)
                .list();
    }
}
