package br.com.evangelista.arvore.modules.solicitacao.domain;

import java.time.LocalDateTime;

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
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;

/**
 * Pedido de um familiar para mudar a árvore. Os dados propostos ficam em JSON e só
 * são aplicados quando o administrador aprova.
 */
@Entity
@Table(name = "solicitacao")
public class Solicitacao extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo", nullable = false, length = 30)
    public TipoSolicitacao tipo;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    public StatusSolicitacao status = StatusSolicitacao.PENDENTE;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "autor_id", nullable = false)
    public Usuario autor;

    /** Pessoa da árvore a partir da qual o pedido foi feito (pode ser nula). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pessoa_referencia_id")
    public Pessoa pessoaReferencia;

    /** Frase curta para a lista do administrador. */
    @Column(name = "resumo", nullable = false, length = 500)
    public String resumo;

    /** Dados propostos, em JSON (formato depende do tipo). */
    @Column(name = "dados", nullable = false, length = 20000)
    public String dados;

    /** Comentário de quem pediu (fonte da informação, etc.). */
    @Column(name = "observacao", length = 2000)
    public String observacao;

    /** Resposta do administrador (motivo da rejeição, por exemplo). */
    @Column(name = "resposta", length = 2000)
    public String resposta;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pessoa_criada_id")
    public Pessoa pessoaCriada;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "analisado_por_id")
    public Usuario analisadoPor;

    @Column(name = "criado_em", nullable = false)
    public LocalDateTime criadoEm;

    @Column(name = "analisado_em")
    public LocalDateTime analisadoEm;

    @PrePersist
    void aoCriar() {
        criadoEm = LocalDateTime.now();
    }
}
