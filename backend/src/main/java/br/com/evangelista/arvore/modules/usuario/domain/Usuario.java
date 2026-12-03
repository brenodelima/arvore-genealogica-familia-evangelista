package br.com.evangelista.arvore.modules.usuario.domain;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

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

/** Quem acessa o sistema. A identidade vem do Keycloak (conta própria ou Google). */
@Entity
@Table(name = "usuario")
public class Usuario extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    /** "sub" do token do Keycloak. */
    @Column(name = "keycloak_id", nullable = false, unique = true, length = 100)
    public String keycloakId;

    @Column(name = "email", length = 200)
    public String email;

    @Column(name = "nome_completo", length = 200)
    public String nomeCompleto;

    @Column(name = "data_nascimento")
    public LocalDate dataNascimento;

    @Column(name = "telefone", length = 30)
    public String telefone;

    /** Texto livre: "sou neto de João Evangelista e Maria...". Ajuda o administrador a aprovar. */
    @Column(name = "parentesco_informado", length = 500)
    public String parentescoInformado;

    @Enumerated(EnumType.STRING)
    @Column(name = "perfil", nullable = false, length = 20)
    public PerfilUsuario perfil = PerfilUsuario.MEMBRO;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    public StatusUsuario status = StatusUsuario.CADASTRO_INCOMPLETO;

    /** A pessoa da árvore que este usuário é (definida pelo administrador). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pessoa_id")
    public Pessoa pessoa;

    @Column(name = "motivo_rejeicao", length = 500)
    public String motivoRejeicao;

    @Column(name = "criado_em", nullable = false)
    public LocalDateTime criadoEm;

    @Column(name = "analisado_em")
    public LocalDateTime analisadoEm;

    @PrePersist
    void aoCriar() {
        criadoEm = LocalDateTime.now();
    }

    public boolean ehAdmin() {
        return perfil == PerfilUsuario.ADMIN;
    }

    public static Optional<Usuario> porKeycloakId(String keycloakId) {
        return find("keycloakId", keycloakId).firstResultOptional();
    }
}
