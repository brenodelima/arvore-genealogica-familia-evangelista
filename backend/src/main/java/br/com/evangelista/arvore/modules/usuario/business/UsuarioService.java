package br.com.evangelista.arvore.modules.usuario.business;

import java.time.LocalDateTime;
import java.util.List;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Event;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import br.com.evangelista.arvore.core.exception.NaoEncontradoException;
import br.com.evangelista.arvore.core.exception.NegocioException;
import br.com.evangelista.arvore.core.security.UsuarioLogado;
import br.com.evangelista.arvore.modules.aviso.PendenciaCriada;
import br.com.evangelista.arvore.modules.foto.domain.Foto;
import br.com.evangelista.arvore.modules.pessoa.business.PessoaService;
import br.com.evangelista.arvore.modules.solicitacao.domain.Solicitacao;
import br.com.evangelista.arvore.modules.solicitacao.domain.StatusSolicitacao;
import br.com.evangelista.arvore.modules.usuario.domain.StatusUsuario;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;
import br.com.evangelista.arvore.modules.usuario.dto.UsuarioDtos.CompletarCadastroRequest;
import br.com.evangelista.arvore.modules.usuario.dto.UsuarioDtos.PendenciasResponse;
import br.com.evangelista.arvore.modules.usuario.dto.UsuarioDtos.UsuarioResponse;

/** Cadastro de quem acessa (nome completo, nascimento e telefone obrigatórios) e aprovação pelo administrador. */
@ApplicationScoped
@Transactional
public class UsuarioService {

    @Inject
    UsuarioLogado usuarioLogado;

    @Inject
    PessoaService pessoaService;

    @Inject
    Event<PendenciaCriada> pendencias;

    public UsuarioResponse eu() {
        return UsuarioResponse.de(usuarioLogado.usuario());
    }

    public UsuarioResponse completarCadastro(CompletarCadastroRequest req) {
        Usuario usuario = usuarioLogado.usuario();
        String digitos = req.telefone().replaceAll("\\D", "");
        if (digitos.length() < 10 || digitos.length() > 13) {
            throw new NegocioException("Telefone inválido. Informe DDD + número.");
        }
        usuario.nomeCompleto = req.nomeCompleto().trim().replaceAll("\\s+", " ");
        usuario.dataNascimento = req.dataNascimento();
        usuario.telefone = req.telefone().trim();
        usuario.parentescoInformado = req.parentescoInformado() == null || req.parentescoInformado().isBlank()
                ? null : req.parentescoInformado().trim();

        if (usuario.ehAdmin()) {
            usuario.status = StatusUsuario.APROVADO;
        } else if (usuario.status != StatusUsuario.APROVADO) {
            // Primeiro envio ou reenvio depois de rejeitado: volta para a fila do administrador
            // (corrigir os dados enquanto espera não avisa de novo)
            if (usuario.status != StatusUsuario.AGUARDANDO_APROVACAO) {
                pendencias.fire(PendenciaCriada.CADASTRO);
            }
            usuario.status = StatusUsuario.AGUARDANDO_APROVACAO;
            usuario.motivoRejeicao = null;
        }
        return UsuarioResponse.de(usuario);
    }

    public List<UsuarioResponse> listar(StatusUsuario status) {
        usuarioLogado.exigirAdmin();
        List<Usuario> lista = status == null
                ? Usuario.list("order by nomeCompleto")
                : Usuario.list("status = ?1 order by criadoEm", status);
        return lista.stream().map(UsuarioResponse::de).toList();
    }

    public UsuarioResponse aprovar(Long id, Long pessoaId) {
        usuarioLogado.exigirAdmin();
        Usuario usuario = obter(id);
        if (usuario.status == StatusUsuario.CADASTRO_INCOMPLETO) {
            throw new NegocioException("Este usuário ainda não completou o cadastro.");
        }
        usuario.status = StatusUsuario.APROVADO;
        usuario.motivoRejeicao = null;
        usuario.analisadoEm = LocalDateTime.now();
        if (pessoaId != null) {
            usuario.pessoa = pessoaService.obter(pessoaId);
        }
        return UsuarioResponse.de(usuario);
    }

    public UsuarioResponse rejeitar(Long id, String motivo) {
        Usuario admin = usuarioLogado.exigirAdmin();
        Usuario usuario = obter(id);
        if (usuario.id.equals(admin.id)) {
            throw new NegocioException("Você não pode rejeitar o seu próprio cadastro.");
        }
        usuario.status = StatusUsuario.REJEITADO;
        usuario.motivoRejeicao = motivo == null || motivo.isBlank() ? null : motivo.trim();
        usuario.analisadoEm = LocalDateTime.now();
        return UsuarioResponse.de(usuario);
    }

    /** Diz qual pessoa da árvore este usuário é (ou desfaz, com pessoaId nulo). */
    public UsuarioResponse vincularPessoa(Long id, Long pessoaId) {
        usuarioLogado.exigirAdmin();
        Usuario usuario = obter(id);
        usuario.pessoa = pessoaId == null ? null : pessoaService.obter(pessoaId);
        return UsuarioResponse.de(usuario);
    }

    public PendenciasResponse pendencias() {
        usuarioLogado.exigirAdmin();
        return new PendenciasResponse(
                Usuario.count("status", StatusUsuario.AGUARDANDO_APROVACAO),
                Solicitacao.count("status", StatusSolicitacao.PENDENTE),
                Foto.count("aprovada", false));
    }

    private Usuario obter(Long id) {
        Usuario usuario = Usuario.findById(id);
        if (usuario == null) {
            throw new NaoEncontradoException("Usuário " + id + " não encontrado.");
        }
        return usuario;
    }
}
