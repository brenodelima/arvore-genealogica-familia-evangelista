package br.com.evangelista.arvore.modules.acesso.domain;

import java.time.LocalDateTime;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import br.com.evangelista.arvore.modules.usuario.domain.Usuario;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;

/** Uma visita ao site, com ou sem login. Termina depois de 30 minutos sem atividade. */
@Entity
@Table(name = "acesso")
public class Acesso extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    /** Código aleatório guardado no navegador: serve só para contar aparelhos diferentes. */
    @Column(name = "navegador_id", nullable = false, length = 36)
    public String navegadorId;

    /** Quem entrou com login durante a visita; null = visitante. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    public Usuario usuario;

    @Column(name = "inicio", nullable = false)
    public LocalDateTime inicio;

    @Column(name = "ultima_atividade", nullable = false)
    public LocalDateTime ultimaAtividade;

    /** Quantas telas foram abertas na visita. */
    @Column(name = "paginas", nullable = false)
    public int paginas;

    @Column(name = "dispositivo", nullable = false, length = 20)
    public String dispositivo;

    @Column(name = "sistema", nullable = false, length = 20)
    public String sistema;

    @Column(name = "navegador", nullable = false, length = 20)
    public String navegador;

    /** De onde a visita começou; null nas gravadas antes de o IP ser guardado. */
    @Column(name = "ip", length = 45)
    public String ip;

    /** Local aproximado indicado pelo IP (costuma ser a cidade do provedor de internet). */
    @Column(name = "cidade", length = 150)
    public String cidade;

    @Column(name = "estado", length = 100)
    public String estado;

    @Column(name = "pais", length = 100)
    public String pais;

    /** "Itapetinga, Bahia" ou, fora do Brasil, "Lisboa, Lisboa, Portugal"; null se não deu para descobrir. */
    public String local() {
        String local = Stream.of(cidade, estado, "Brasil".equals(pais) && (cidade != null || estado != null) ? null : pais)
                .filter(Objects::nonNull).collect(Collectors.joining(", "));
        return local.isEmpty() ? null : local;
    }
}
