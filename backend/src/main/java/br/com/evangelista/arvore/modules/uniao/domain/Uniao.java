package br.com.evangelista.arvore.modules.uniao.domain;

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
import jakarta.persistence.Table;

import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;

/**
 * Relacionamento entre duas pessoas (casamento, união estável, namoro, relacionamento eventual...).
 * Pode ter início e fim; uma pessoa pode ter várias uniões ao longo da vida.
 * Filhos de um casal sem união cadastrada também aparecem na árvore (relacionamento "não informado").
 */
@Entity
@Table(name = "uniao")
public class Uniao extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pessoa_a_id", nullable = false)
    public Pessoa pessoaA;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pessoa_b_id", nullable = false)
    public Pessoa pessoaB;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo", nullable = false, length = 30)
    public TipoUniao tipo;

    @Column(name = "data_inicio")
    public LocalDate dataInicio;

    @Column(name = "data_fim")
    public LocalDate dataFim;

    @Enumerated(EnumType.STRING)
    @Column(name = "motivo_fim", length = 30)
    public MotivoFimUniao motivoFim;

    @Column(name = "observacao", length = 1000)
    public String observacao;

    @Column(name = "criado_em", nullable = false)
    public LocalDateTime criadoEm;

    @PrePersist
    void aoCriar() {
        criadoEm = LocalDateTime.now();
    }

    /** O outro lado da união, visto a partir de {@code pessoaId}. */
    public Pessoa parceiroDe(Long pessoaId) {
        return pessoaA.id.equals(pessoaId) ? pessoaB : pessoaA;
    }

    public static List<Uniao> daPessoa(Long pessoaId) {
        return list("pessoaA.id = ?1 or pessoaB.id = ?1 order by dataInicio nulls last, id", pessoaId);
    }
}
