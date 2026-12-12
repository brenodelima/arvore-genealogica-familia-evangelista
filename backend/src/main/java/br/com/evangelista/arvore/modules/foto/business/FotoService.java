package br.com.evangelista.arvore.modules.foto.business;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.UUID;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Event;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import br.com.evangelista.arvore.core.exception.AcessoNegadoException;
import br.com.evangelista.arvore.core.exception.NaoEncontradoException;
import br.com.evangelista.arvore.core.exception.NegocioException;
import br.com.evangelista.arvore.modules.aviso.PendenciaCriada;
import br.com.evangelista.arvore.modules.foto.domain.Foto;
import br.com.evangelista.arvore.modules.foto.dto.FotoResponse;
import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;

/** Até 2 fotos por familiar. As de membros ficam pendentes até o administrador aprovar. */
@ApplicationScoped
@Transactional
public class FotoService {

    private static final Logger LOG = Logger.getLogger(FotoService.class);

    public record ArquivoFoto(Path caminho, String contentType) {
    }

    @Inject
    Event<PendenciaCriada> pendencias;

    @ConfigProperty(name = "arvore.fotos.diretorio")
    String diretorio;

    @ConfigProperty(name = "arvore.fotos.tamanho-maximo", defaultValue = "5242880")
    long tamanhoMaximo;

    /** Fotos que o usuário pode ver: aprovadas, ou pendentes se for o administrador ou quem enviou (null = visitante). */
    public List<FotoResponse> listar(Long pessoaId, Usuario usuario) {
        return Foto.daPessoa(pessoaId).stream()
                .map(f -> (Foto) f)
                .filter(f -> podeVer(f, usuario))
                .map(FotoResponse::de)
                .toList();
    }

    public List<FotoResponse> pendentes() {
        return Foto.<Foto>list("aprovada = false order by id").stream().map(FotoResponse::de).toList();
    }

    public FotoResponse enviar(Long pessoaId, Path arquivoEnviado, long tamanho, String legenda, Usuario autor) {
        Pessoa pessoa = Pessoa.findById(pessoaId);
        if (pessoa == null) {
            throw new NaoEncontradoException("Pessoa " + pessoaId + " não encontrada.");
        }
        if (Foto.count("pessoa.id", pessoaId) >= Foto.MAXIMO_POR_PESSOA) {
            throw new NegocioException("Cada familiar pode ter no máximo " + Foto.MAXIMO_POR_PESSOA
                    + " fotos. Peça ao administrador para remover uma antes de enviar outra.");
        }
        if (tamanho <= 0) {
            throw new NegocioException("Selecione uma foto.");
        }
        if (tamanho > tamanhoMaximo) {
            throw new NegocioException("A foto deve ter no máximo " + (tamanhoMaximo / (1024 * 1024)) + " MB.");
        }
        String[] tipo = identificarImagem(arquivoEnviado);

        String nomeArquivo = UUID.randomUUID() + "." + tipo[1];
        try {
            Path pasta = Path.of(diretorio);
            Files.createDirectories(pasta);
            Files.copy(arquivoEnviado, pasta.resolve(nomeArquivo), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new IllegalStateException("Não foi possível gravar a foto", e);
        }

        Foto foto = new Foto();
        foto.pessoa = pessoa;
        foto.arquivo = nomeArquivo;
        foto.contentType = tipo[0];
        foto.tamanho = tamanho;
        foto.legenda = legenda == null || legenda.isBlank() ? null : legenda.trim();
        foto.aprovada = autor.ehAdmin();
        foto.enviadaPor = autor;
        foto.persist();
        if (!foto.aprovada) {
            pendencias.fire(PendenciaCriada.FOTO);
        }
        return FotoResponse.de(foto);
    }

    public ArquivoFoto arquivo(Long fotoId, Usuario usuario) {
        Foto foto = obter(fotoId);
        if (!podeVer(foto, usuario)) {
            throw new AcessoNegadoException("Esta foto ainda não foi aprovada.");
        }
        Path caminho = Path.of(diretorio).resolve(foto.arquivo);
        if (!Files.exists(caminho)) {
            throw new NaoEncontradoException("Arquivo da foto não encontrado.");
        }
        return new ArquivoFoto(caminho, foto.contentType);
    }

    public FotoResponse aprovar(Long fotoId) {
        Foto foto = obter(fotoId);
        foto.aprovada = true;
        return FotoResponse.de(foto);
    }

    /** O administrador exclui qualquer foto; o membro só a que ele mesmo enviou e ainda está pendente. */
    public void excluir(Long fotoId, Usuario usuario) {
        Foto foto = obter(fotoId);
        boolean minhaPendente = !foto.aprovada && foto.enviadaPor != null && foto.enviadaPor.id.equals(usuario.id);
        if (!usuario.ehAdmin() && !minhaPendente) {
            throw new AcessoNegadoException("Somente o administrador pode remover esta foto.");
        }
        apagar(foto);
    }

    public void excluirTodasDaPessoa(Long pessoaId) {
        Foto.<Foto>list("pessoa.id", pessoaId).forEach(this::apagar);
    }

    private void apagar(Foto foto) {
        try {
            Files.deleteIfExists(Path.of(diretorio).resolve(foto.arquivo));
        } catch (IOException e) {
            LOG.warnf(e, "Não foi possível apagar o arquivo da foto %s", foto.arquivo);
        }
        foto.delete();
    }

    private Foto obter(Long fotoId) {
        Foto foto = Foto.findById(fotoId);
        if (foto == null) {
            throw new NaoEncontradoException("Foto " + fotoId + " não encontrada.");
        }
        return foto;
    }

    /** usuario null = visitante: só as aprovadas. */
    private static boolean podeVer(Foto foto, Usuario usuario) {
        if (foto.aprovada) {
            return true;
        }
        return usuario != null && (usuario.ehAdmin()
                || (foto.enviadaPor != null && foto.enviadaPor.id.equals(usuario.id)));
    }

    /** Confere pelos primeiros bytes que é mesmo uma imagem JPEG, PNG ou WEBP: {contentType, extensão}. */
    private static String[] identificarImagem(Path arquivo) {
        byte[] b = new byte[12];
        int lidos;
        try (InputStream in = Files.newInputStream(arquivo)) {
            lidos = in.readNBytes(b, 0, b.length);
        } catch (IOException e) {
            throw new NegocioException("Não foi possível ler a foto enviada.");
        }
        if (lidos >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return new String[] { "image/jpeg", "jpg" };
        }
        if (lidos >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') {
            return new String[] { "image/png", "png" };
        }
        if (lidos >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
            return new String[] { "image/webp", "webp" };
        }
        throw new NegocioException("Envie uma foto em JPG, PNG ou WEBP.");
    }
}
