package br.com.evangelista.arvore.modules.video.domain;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;

/** Vídeo da família no YouTube (guardamos só o código do vídeo) e os familiares que aparecem nele. */
@Entity
@Table(name = "video")
public class Video extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    /** O código de 11 caracteres do YouTube (o "v=" do endereço). */
    @Column(name = "youtube_id", nullable = false, length = 20)
    public String youtubeId;

    @Column(name = "titulo", nullable = false, length = 200)
    public String titulo;

    @Column(name = "descricao", length = 4000)
    public String descricao;

    @ManyToMany
    @JoinTable(name = "video_pessoa",
            joinColumns = @JoinColumn(name = "video_id"),
            inverseJoinColumns = @JoinColumn(name = "pessoa_id"))
    public List<Pessoa> pessoas = new ArrayList<>();

    @Column(name = "criado_em", nullable = false)
    public LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    public LocalDateTime atualizadoEm;

    @PrePersist
    void aoCriar() {
        criadoEm = LocalDateTime.now();
        atualizadoEm = criadoEm;
    }

    @PreUpdate
    void aoAtualizar() {
        atualizadoEm = LocalDateTime.now();
    }

    public static List<Video> todos() {
        return list("order by id desc");
    }

    public static List<Video> daPessoa(Long pessoaId) {
        return list("select distinct v from Video v join v.pessoas p where p.id = ?1 order by v.id desc", pessoaId);
    }
}
