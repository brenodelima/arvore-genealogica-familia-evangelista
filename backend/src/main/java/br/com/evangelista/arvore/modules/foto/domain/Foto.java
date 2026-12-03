package br.com.evangelista.arvore.modules.foto.domain;

import java.time.LocalDateTime;
import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;

/** Foto de um familiar (no máximo 2 por pessoa). O arquivo fica na pasta configurada. */
@Entity
@Table(name = "foto")
public class Foto extends PanacheEntityBase {

    public static final int MAXIMO_POR_PESSOA = 2;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pessoa_id", nullable = false)
    public Pessoa pessoa;

    /** Nome do arquivo gravado em disco. */
    @Column(name = "arquivo", nullable = false, length = 200)
    public String arquivo;

    @Column(name = "content_type", nullable = false, length = 100)
    public String contentType;

    @Column(name = "tamanho", nullable = false)
    public long tamanho;

    @Column(name = "legenda", length = 300)
    public String legenda;

    /** Fotos enviadas por membros só aparecem para todos depois de aprovadas. */
    @Column(name = "aprovada", nullable = false)
    public boolean aprovada;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "enviada_por_id")
    public Usuario enviadaPor;

    @Column(name = "criado_em", nullable = false)
    public LocalDateTime criadoEm;

    @PrePersist
    void aoCriar() {
        criadoEm = LocalDateTime.now();
    }

    public static List<Foto> daPessoa(Long pessoaId) {
        return list("pessoa.id = ?1 order by id", pessoaId);
    }

    public static Long primeiraAprovadaDe(Long pessoaId) {
        return find("pessoa.id = ?1 and aprovada = true order by id", pessoaId)
                .firstResultOptional()
                .map(f -> ((Foto) f).id)
                .orElse(null);
    }
}
