package br.com.evangelista.arvore.modules.painel.business;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import br.com.evangelista.arvore.core.security.UsuarioLogado;
import br.com.evangelista.arvore.modules.foto.domain.Foto;
import br.com.evangelista.arvore.modules.foto.dto.FotoResponse;
import br.com.evangelista.arvore.modules.painel.dto.PainelDtos.EventoLinhaDoTempo;
import br.com.evangelista.arvore.modules.painel.dto.PainelDtos.NovoMembro;
import br.com.evangelista.arvore.modules.painel.dto.PainelDtos.PainelResponse;
import br.com.evangelista.arvore.modules.painel.dto.PainelDtos.TipoEvento;
import br.com.evangelista.arvore.modules.pessoa.business.PessoaService;
import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.pessoa.domain.Sexo;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResumo;
import br.com.evangelista.arvore.modules.uniao.domain.TipoUniao;
import br.com.evangelista.arvore.modules.uniao.domain.Uniao;

/** Números, novos membros, linha do tempo e memórias para a página inicial. */
@ApplicationScoped
@Transactional
public class PainelService {

    @Inject
    UsuarioLogado usuarioLogado;

    @Inject
    PessoaService pessoaService;

    public PainelResponse painel() {
        usuarioLogado.exigirAprovado();
        Pessoa raiz = pessoaService.raizDaFamilia();
        List<NovoMembro> novos = Pessoa.<Pessoa>find("order by criadoEm desc, id desc").page(0, 4).list()
                .stream()
                .map(p -> new NovoMembro(PessoaResumo.de(p), parentesco(p), p.criadoEm,
                        Foto.count("pessoa.id = ?1 and aprovada = true", p.id)))
                .toList();
        List<EventoLinhaDoTempo> eventos = linhaDoTempo(true);
        return new PainelResponse(
                Pessoa.count(),
                Foto.count("aprovada", true),
                geracoes(),
                PessoaResumo.de(raiz),
                novos,
                eventos.subList(0, Math.min(4, eventos.size())),
                memorias(12));
    }

    /** Fotos aprovadas, das mais novas para as mais antigas. */
    public List<FotoResponse> memorias(int limite) {
        usuarioLogado.exigirAprovado();
        return Foto.<Foto>find("aprovada = true order by id desc").page(0, limite).list()
                .stream().map(FotoResponse::de).toList();
    }

    /**
     * Nascimentos, falecimentos e uniões com data conhecida.
     *
     * @param recentesPrimeiro true: do mais recente ao mais antigo; false: em ordem cronológica
     */
    public List<EventoLinhaDoTempo> linhaDoTempo(boolean recentesPrimeiro) {
        usuarioLogado.exigirAprovado();
        List<EventoLinhaDoTempo> eventos = new ArrayList<>();
        for (Pessoa p : Pessoa.<Pessoa>listAll()) {
            if (p.dataNascimento != null) {
                eventos.add(new EventoLinhaDoTempo(TipoEvento.NASCIMENTO, p.dataNascimento,
                        "Nascimento de " + p.nomeCompleto, p.id, null));
            }
            if (p.dataFalecimento != null) {
                eventos.add(new EventoLinhaDoTempo(TipoEvento.FALECIMENTO, p.dataFalecimento,
                        "Falecimento de " + p.nomeCompleto, p.id, null));
            }
        }
        for (Uniao u : Uniao.<Uniao>list("dataInicio is not null")) {
            String rotulo = switch (u.tipo) {
                case CASAMENTO -> "Casamento";
                case UNIAO_ESTAVEL -> "União";
                case NAMORO -> "Namoro";
                default -> "Relacionamento";
            };
            eventos.add(new EventoLinhaDoTempo(TipoEvento.UNIAO, u.dataInicio,
                    rotulo + " de " + primeiroNome(u.pessoaA) + " e " + primeiroNome(u.pessoaB),
                    u.pessoaA.id, u.pessoaB.id));
        }
        Comparator<EventoLinhaDoTempo> porData = Comparator.comparing(EventoLinhaDoTempo::data);
        eventos.sort(recentesPrimeiro ? porData.reversed() : porData);
        return eventos;
    }

    /** Maior número de gerações encadeadas (pai/mãe → filho) cadastradas. */
    private int geracoes() {
        List<Object[]> linhas = Pessoa.getEntityManager()
                .createQuery("select p.id, pa.id, ma.id from Pessoa p left join p.pai pa left join p.mae ma", Object[].class)
                .getResultList();
        Map<Long, Long[]> pais = new HashMap<>();
        for (Object[] l : linhas) {
            pais.put((Long) l[0], new Long[] { (Long) l[1], (Long) l[2] });
        }
        Map<Long, Integer> memoria = new HashMap<>();
        int maior = 0;
        for (Long id : pais.keySet()) {
            maior = Math.max(maior, profundidade(id, pais, memoria, new HashSet<>()));
        }
        return maior;
    }

    private int profundidade(Long id, Map<Long, Long[]> pais, Map<Long, Integer> memoria, Set<Long> caminho) {
        if (id == null) {
            return 0;
        }
        Integer conhecida = memoria.get(id);
        if (conhecida != null) {
            return conhecida;
        }
        if (!caminho.add(id)) {
            return 0; // ciclo (não deveria existir: o cadastro impede)
        }
        Long[] pm = pais.getOrDefault(id, new Long[2]);
        int valor = 1 + Math.max(profundidade(pm[0], pais, memoria, caminho), profundidade(pm[1], pais, memoria, caminho));
        caminho.remove(id);
        memoria.put(id, valor);
        return valor;
    }

    /** "Filho de Carlos", "Filha de Ana", "Esposa de João"... */
    private static String parentesco(Pessoa p) {
        Pessoa genitor = p.pai != null ? p.pai : p.mae;
        if (genitor != null) {
            String filho = switch (p.sexo) {
                case MASCULINO -> "Filho";
                case FEMININO -> "Filha";
                default -> "Filho(a)";
            };
            return filho + " de " + primeiroNome(genitor);
        }
        List<Uniao> unioes = Uniao.daPessoa(p.id);
        if (!unioes.isEmpty()) {
            Uniao u = unioes.get(0);
            String papel = u.tipo == TipoUniao.CASAMENTO
                    ? (p.sexo == Sexo.FEMININO ? "Esposa" : p.sexo == Sexo.MASCULINO ? "Esposo" : "Cônjuge")
                    : (p.sexo == Sexo.FEMININO ? "Companheira" : p.sexo == Sexo.MASCULINO ? "Companheiro" : "Parceiro(a)");
            return papel + " de " + primeiroNome(u.parceiroDe(p.id));
        }
        if (Pessoa.count("pai.id = ?1 or mae.id = ?1", p.id) > 0) {
            return p.sexo == Sexo.FEMININO ? "Mãe na família" : "Pai na família";
        }
        return null;
    }

    private static String primeiroNome(Pessoa p) {
        return p.nomeCompleto.split("\\s+")[0];
    }
}
