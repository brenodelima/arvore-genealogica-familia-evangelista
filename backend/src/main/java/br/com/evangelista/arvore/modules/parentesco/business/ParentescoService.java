package br.com.evangelista.arvore.modules.parentesco.business;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.EntityManager;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import br.com.evangelista.arvore.core.exception.NaoEncontradoException;
import br.com.evangelista.arvore.core.exception.NegocioException;
import br.com.evangelista.arvore.modules.parentesco.business.CalculoParentesco.Membro;
import br.com.evangelista.arvore.modules.parentesco.business.CalculoParentesco.Par;
import br.com.evangelista.arvore.modules.parentesco.dto.ParentescoResponse;
import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.pessoa.domain.Sexo;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResumo;
import br.com.evangelista.arvore.modules.uniao.domain.MotivoFimUniao;
import br.com.evangelista.arvore.modules.uniao.domain.TipoUniao;

/** Monta a família inteira (só ids, pais e relacionamentos) e pergunta ao cálculo como duas pessoas são parentes. */
@ApplicationScoped
@Transactional
public class ParentescoService {

    @Inject
    EntityManager em;

    public ParentescoResponse descobrir(Long a, Long b) {
        if (a == null || b == null) {
            throw new NegocioException("Escolha as duas pessoas.");
        }
        if (a.equals(b)) {
            throw new NegocioException("Escolha duas pessoas diferentes.");
        }
        Pessoa pa = obter(a);
        Pessoa pb = obter(b);

        List<Membro> membros = em.createQuery(
                "select p.id, pai.id, mae.id, p.sexo, p.apelido, p.nomeCompleto from Pessoa p"
                        + " left join p.pai pai left join p.mae mae", Object[].class)
                .getResultList().stream()
                .map(r -> new Membro((Long) r[0], (Long) r[1], (Long) r[2], (Sexo) r[3], nomeCurto((String) r[4], (String) r[5])))
                .toList();
        List<Par> pares = em.createQuery(
                "select u.pessoaA.id, u.pessoaB.id, u.tipo, u.dataFim, u.motivoFim from Uniao u", Object[].class)
                .getResultList().stream()
                .map(r -> new Par((Long) r[0], (Long) r[1], (TipoUniao) r[2],
                        (LocalDate) r[3] != null || (MotivoFimUniao) r[4] != null))
                .toList();

        List<CalculoParentesco.Vinculo> vinculos = new CalculoParentesco(membros, pares).calcular(a, b);

        Map<Long, PessoaResumo> resumos = new HashMap<>();
        resumos.put(a, PessoaResumo.de(pa));
        resumos.put(b, PessoaResumo.de(pb));
        List<ParentescoResponse.Vinculo> resposta = vinculos.stream()
                .map(v -> new ParentescoResponse.Vinculo(v.natureza().name(), v.titulo(), v.frase(), v.lados(),
                        resumos(v.ancestrais(), resumos), resumos(v.caminhoA(), resumos), resumos(v.caminhoB(), resumos),
                        v.via() == null ? null : resumo(v.via(), resumos)))
                .toList();
        return new ParentescoResponse(resumos.get(a), resumos.get(b), resposta);
    }

    /** Primeiro apelido (se houver) ou primeiro nome, para as frases ficarem curtas: "Breno é primo de Naninha". */
    static String nomeCurto(String apelido, String nomeCompleto) {
        String primeiroApelido = apelido == null ? "" : apelido.split(",")[0].trim();
        if (!primeiroApelido.isEmpty()) {
            return primeiroApelido;
        }
        String nome = nomeCompleto == null ? "" : nomeCompleto.trim();
        int espaco = nome.indexOf(' ');
        return espaco > 0 ? nome.substring(0, espaco) : nome;
    }

    private static List<PessoaResumo> resumos(List<Long> ids, Map<Long, PessoaResumo> cache) {
        return ids.stream().map(id -> resumo(id, cache)).toList();
    }

    private static PessoaResumo resumo(Long id, Map<Long, PessoaResumo> cache) {
        return cache.computeIfAbsent(id, k -> PessoaResumo.de(Pessoa.findById(k)));
    }

    private static Pessoa obter(Long id) {
        Pessoa p = Pessoa.findById(id);
        if (p == null) {
            throw new NaoEncontradoException("Pessoa " + id + " não encontrada.");
        }
        return p;
    }
}
