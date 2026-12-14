package br.com.evangelista.arvore.modules.acesso.business;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Stream;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import br.com.evangelista.arvore.core.security.UsuarioLogado;
import br.com.evangelista.arvore.modules.acesso.domain.Acesso;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.Contagem;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.FiltroVisitas;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.LocalConhecido;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.PaginaVisitas;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.PessoaQueAcessou;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.ResumoAcessos;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.VisitaResponse;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.VisitasDoDia;
import br.com.evangelista.arvore.modules.acesso.dto.AcessoDtos.VisitasPorAparelho;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;
import io.quarkus.panache.common.Parameters;

/** Registro das visitas ao site e os números que o administrador vê. */
@ApplicationScoped
@Transactional
public class AcessoService {

    /** Sem atividade por esse tempo, a próxima tela aberta conta como outra visita. */
    private static final Duration FIM_DA_VISITA = Duration.ofMinutes(30);
    private static final int DIAS_DO_GRAFICO = 30;
    private static final int VISITAS_POR_PAGINA = 30;

    @Inject
    UsuarioLogado usuarioLogado;

    @Inject
    EntityManager em;

    @Inject
    LocalizacaoIp localizacao;

    /** Chamado a cada tela aberta: continua a visita em andamento deste navegador ou começa outra. */
    public void registrar(String navegadorId, String userAgent, String ip) {
        if (Aparelho.ehRobo(userAgent)) {
            return;
        }
        Usuario usuario = usuarioLogado.cadastradoOuNulo();
        LocalDateTime agora = LocalDateTime.now();
        Acesso visita = Acesso.<Acesso>find(
                "navegadorId = ?1 and ultimaAtividade > ?2 order by ultimaAtividade desc, id desc",
                navegadorId, agora.minus(FIM_DA_VISITA)).firstResult();

        // Outra pessoa entrou no mesmo aparelho: é outra visita
        boolean outraPessoa = visita != null && usuario != null && visita.usuario != null
                && !visita.usuario.id.equals(usuario.id);
        if (visita == null || outraPessoa) {
            Aparelho aparelho = Aparelho.de(userAgent);
            visita = new Acesso();
            visita.navegadorId = navegadorId;
            visita.inicio = agora;
            visita.dispositivo = aparelho.dispositivo();
            visita.sistema = aparelho.sistema();
            visita.navegador = aparelho.navegador();
        }
        if (visita.ip == null && LocalizacaoIp.ehIp(ip)) {
            LocalizacaoIp.Local local = localizacao.localDe(ip);
            visita.ip = ip;
            visita.cidade = local.cidade();
            visita.estado = local.estado();
            visita.pais = local.pais();
        }
        if (usuario != null) {
            visita.usuario = usuario;
        }
        visita.ultimaAtividade = agora;
        visita.paginas++;
        visita.persist();
    }

    public ResumoAcessos resumo() {
        usuarioLogado.exigirAdmin();
        LocalDate hoje = LocalDate.now();
        return new ResumoAcessos(
                em.createQuery("select min(a.inicio) from Acesso a", LocalDateTime.class).getSingleResult(),
                contar(hoje),
                contar(hoje.minusDays(6)),
                contar(hoje.minusDays(29)),
                contar(LocalDate.of(2000, 1, 1)),
                porDia(hoje),
                porAparelho(hoje.minusDays(29)),
                pessoas(),
                locais());
    }

    /** Visitas da mais recente para a mais antiga. */
    public PaginaVisitas visitas(FiltroVisitas filtro, int pagina) {
        usuarioLogado.exigirAdmin();
        int indice = Math.max(0, pagina);
        Parameters valores = new Parameters();
        String condicao = condicao(filtro, valores);
        List<VisitaResponse> lista = Acesso.<Acesso>find(
                "from Acesso a left join fetch a.usuario where " + condicao + " order by a.inicio desc, a.id desc", valores)
                .page(indice, VISITAS_POR_PAGINA).stream().map(VisitaResponse::de).toList();
        long total = Acesso.count("from Acesso a where " + condicao, valores);
        return new PaginaVisitas(lista, total, (indice + 1L) * VISITAS_POR_PAGINA < total);
    }

    private static String condicao(FiltroVisitas f, Parameters valores) {
        StringBuilder sql = new StringBuilder("1 = 1");
        if (f.usuarioId() != null) {
            filtrar(sql, valores, "a.usuario.id = :usuario", "usuario", f.usuarioId());
        }
        if (f.comLogin() != null) {
            sql.append(f.comLogin() ? " and a.usuario is not null" : " and a.usuario is null");
        }
        if (preenchido(f.pais())) {
            filtrar(sql, valores, "a.pais = :pais", "pais", f.pais());
        }
        if (preenchido(f.estado())) {
            filtrar(sql, valores, "a.estado = :estado", "estado", f.estado());
        }
        if (preenchido(f.cidade())) {
            filtrar(sql, valores, "a.cidade = :cidade", "cidade", f.cidade());
        }
        if (preenchido(f.ip())) {
            filtrar(sql, valores, "locate(:ip, lower(a.ip)) > 0", "ip", f.ip().trim().toLowerCase(Locale.ROOT));
        }
        if (preenchido(f.dispositivo())) {
            filtrar(sql, valores, "a.dispositivo = :dispositivo", "dispositivo", f.dispositivo());
        }
        if (f.de() != null) {
            filtrar(sql, valores, "a.inicio >= :de", "de", f.de().atStartOfDay());
        }
        if (f.ate() != null) {
            filtrar(sql, valores, "a.inicio < :ate", "ate", f.ate().plusDays(1).atStartOfDay());
        }
        return sql.toString();
    }

    private static void filtrar(StringBuilder sql, Parameters valores, String trecho, String nome, Object valor) {
        sql.append(" and ").append(trecho);
        valores.and(nome, valor);
    }

    private static boolean preenchido(String valor) {
        return valor != null && !valor.isBlank();
    }

    private List<LocalConhecido> locais() {
        return em.createQuery("""
                select distinct a.pais, a.estado, a.cidade from Acesso a where a.pais is not null
                order by a.pais, a.estado, a.cidade""", Object[].class).getResultList().stream()
                .map(l -> new LocalConhecido((String) l[0], (String) l[1], (String) l[2])).toList();
    }

    private Contagem contar(LocalDate desde) {
        Object[] linha = em.createQuery(
                "select count(a), count(distinct a.navegadorId) from Acesso a where a.inicio >= :desde", Object[].class)
                .setParameter("desde", desde.atStartOfDay()).getSingleResult();
        return new Contagem((Long) linha[0], (Long) linha[1]);
    }

    /** Todos os dias do período, inclusive os sem visita. */
    private List<VisitasDoDia> porDia(LocalDate hoje) {
        LocalDate primeiro = hoje.minusDays(DIAS_DO_GRAFICO - 1L);
        Map<LocalDate, Long> contagem = new HashMap<>();
        em.createQuery("select cast(a.inicio as LocalDate), count(a) from Acesso a where a.inicio >= :desde group by 1",
                Object[].class).setParameter("desde", primeiro.atStartOfDay()).getResultList()
                .forEach(l -> contagem.put((LocalDate) l[0], (Long) l[1]));
        return primeiro.datesUntil(hoje.plusDays(1))
                .map(dia -> new VisitasDoDia(dia, contagem.getOrDefault(dia, 0L))).toList();
    }

    /** Sempre os três tipos, na mesma ordem, mesmo sem visitas. */
    private List<VisitasPorAparelho> porAparelho(LocalDate desde) {
        Map<String, Object[]> contagem = new HashMap<>();
        em.createQuery("""
                select a.dispositivo, sum(case when a.inicio >= :desde then 1 else 0 end), count(a)
                from Acesso a group by a.dispositivo""", Object[].class)
                .setParameter("desde", desde.atStartOfDay()).getResultList()
                .forEach(l -> contagem.put((String) l[0], l));
        return Stream.of("Celular", "Computador", "Tablet").map(tipo -> {
            Object[] l = contagem.get(tipo);
            return new VisitasPorAparelho(tipo, l == null ? 0 : ((Number) l[1]).longValue(), l == null ? 0 : (Long) l[2]);
        }).toList();
    }

    /** Todos que já entraram com login. O cadastro é criado no primeiro acesso, então criadoEm é a data dele. */
    private List<PessoaQueAcessou> pessoas() {
        Map<Long, Object[]> visitas = new HashMap<>();
        em.createQuery("""
                select a.usuario.id, count(a), max(a.ultimaAtividade), sum(a.paginas)
                from Acesso a where a.usuario is not null group by a.usuario.id""", Object[].class)
                .getResultList().forEach(l -> visitas.put((Long) l[0], l));
        // Local da visita mais recente de cada um que tem local conhecido
        Map<Long, String> locais = new HashMap<>();
        Acesso.<Acesso>list("id in (select max(b.id) from Acesso b where b.usuario is not null and b.pais is not null group by b.usuario.id)")
                .forEach(a -> locais.put(a.usuario.id, a.local()));
        return Usuario.<Usuario>listAll().stream().map(u -> {
            Object[] v = visitas.get(u.id);
            return new PessoaQueAcessou(u.id, u.nomeCompleto, u.email, u.telefone, u.ehAdmin(),
                    u.pessoa == null ? null : u.pessoa.id, u.criadoEm,
                    v == null ? null : (LocalDateTime) v[2],
                    locais.get(u.id),
                    v == null ? 0 : (Long) v[1],
                    v == null ? 0 : (Long) v[3]);
        }).sorted(Comparator
                .comparing(PessoaQueAcessou::ultimoAcesso, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(PessoaQueAcessou::primeiroAcesso, Comparator.reverseOrder())).toList();
    }
}
