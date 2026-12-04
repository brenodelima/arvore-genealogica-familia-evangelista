package br.com.evangelista.arvore.modules.video.business;

import java.net.URI;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import br.com.evangelista.arvore.core.exception.NaoEncontradoException;
import br.com.evangelista.arvore.core.exception.NegocioException;
import br.com.evangelista.arvore.modules.pessoa.business.PessoaService;
import br.com.evangelista.arvore.modules.video.domain.Video;
import br.com.evangelista.arvore.modules.video.dto.VideoDtos.VideoDados;
import br.com.evangelista.arvore.modules.video.dto.VideoDtos.VideoResponse;

/** Galeria de vídeos da família (links do YouTube), também vistos na página de cada familiar. */
@ApplicationScoped
@Transactional
public class VideoService {

    private static final Pattern CODIGO = Pattern.compile("[A-Za-z0-9_-]{11}");
    private static final Pattern NO_CAMINHO = Pattern.compile("^/(?:embed|shorts|live|v)/([A-Za-z0-9_-]{11})");
    private static final Pattern NO_PARAMETRO = Pattern.compile("(?:^|&)v=([A-Za-z0-9_-]{11})");

    @Inject
    PessoaService pessoaService;

    /** @param pessoaId só os vídeos em que essa pessoa aparece (null = todos) */
    public List<VideoResponse> listar(Long pessoaId) {
        List<Video> videos = pessoaId == null ? Video.todos() : Video.daPessoa(pessoaId);
        return videos.stream().map(VideoResponse::de).toList();
    }

    public VideoResponse detalhe(Long id) {
        return VideoResponse.de(obter(id));
    }

    public VideoResponse criar(VideoDados dados) {
        Video video = new Video();
        aplicar(video, dados);
        video.persist();
        return VideoResponse.de(video);
    }

    public VideoResponse atualizar(Long id, VideoDados dados) {
        Video video = obter(id);
        aplicar(video, dados);
        return VideoResponse.de(video);
    }

    public void excluir(Long id) {
        obter(id).delete();
    }

    private Video obter(Long id) {
        Video video = Video.findById(id);
        if (video == null) {
            throw new NaoEncontradoException("Vídeo " + id + " não encontrado.");
        }
        return video;
    }

    private void aplicar(Video video, VideoDados d) {
        video.youtubeId = codigoDoYoutube(d.link());
        video.titulo = d.titulo().trim();
        video.descricao = d.descricao() == null || d.descricao().isBlank() ? null : d.descricao().trim();
        video.pessoas.clear();
        if (d.pessoaIds() != null) {
            new LinkedHashSet<>(d.pessoaIds()).forEach(id -> video.pessoas.add(pessoaService.obter(id)));
        }
    }

    /**
     * O código do vídeo a partir do link: youtube.com/watch?v=..., youtu.be/..., youtube.com/shorts/...,
     * youtube.com/embed/..., youtube.com/live/... (ou o próprio código).
     */
    public static String codigoDoYoutube(String link) {
        String texto = link == null ? "" : link.trim();
        if (CODIGO.matcher(texto).matches()) {
            return texto;
        }
        try {
            URI uri = URI.create(texto.startsWith("http") ? texto : "https://" + texto);
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
            String caminho = uri.getPath() == null ? "" : uri.getPath();
            if (host.equals("youtu.be")) {
                Matcher m = Pattern.compile("^/([A-Za-z0-9_-]{11})").matcher(caminho);
                if (m.find()) {
                    return m.group(1);
                }
            } else if (host.equals("youtube.com") || host.endsWith(".youtube.com")
                    || host.equals("youtube-nocookie.com") || host.endsWith(".youtube-nocookie.com")) {
                Matcher m = NO_CAMINHO.matcher(caminho);
                if (m.find()) {
                    return m.group(1);
                }
                if (uri.getRawQuery() != null) {
                    m = NO_PARAMETRO.matcher(uri.getRawQuery());
                    if (m.find()) {
                        return m.group(1);
                    }
                }
            }
        } catch (IllegalArgumentException e) {
            // cai na mensagem abaixo
        }
        throw new NegocioException("Não reconheci esse link. Cole o endereço do vídeo no YouTube, "
                + "por exemplo https://www.youtube.com/watch?v=...");
    }
}
