package br.com.evangelista.arvore.modules.uniao.business;

import java.time.LocalDate;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import br.com.evangelista.arvore.core.exception.NaoEncontradoException;
import br.com.evangelista.arvore.core.exception.NegocioException;
import br.com.evangelista.arvore.modules.pessoa.business.PessoaService;
import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.uniao.domain.TipoUniao;
import br.com.evangelista.arvore.modules.uniao.domain.Uniao;
import br.com.evangelista.arvore.modules.uniao.dto.UniaoDados;

/** Relacionamentos (casamentos, uniões, namoros, relacionamentos eventuais), com início e fim. */
@ApplicationScoped
@Transactional
public class UniaoService {

    @Inject
    PessoaService pessoaService;

    public Uniao obter(Long id) {
        Uniao uniao = Uniao.findById(id);
        if (uniao == null) {
            throw new NaoEncontradoException("Relacionamento " + id + " não encontrado.");
        }
        return uniao;
    }

    public Uniao criar(UniaoDados dados) {
        Uniao uniao = new Uniao();
        aplicar(uniao, dados);
        uniao.persist();
        return uniao;
    }

    public Uniao atualizar(Long id, UniaoDados dados) {
        Uniao uniao = obter(id);
        aplicar(uniao, dados);
        return uniao;
    }

    public void excluir(Long id) {
        obter(id).delete();
    }

    private void aplicar(Uniao uniao, UniaoDados d) {
        if (d.pessoaAId() == null || d.pessoaBId() == null) {
            throw new NegocioException("Informe as duas pessoas do relacionamento.");
        }
        if (d.pessoaAId().equals(d.pessoaBId())) {
            throw new NegocioException("Um relacionamento precisa de duas pessoas diferentes.");
        }
        Pessoa a = pessoaService.obter(d.pessoaAId());
        Pessoa b = pessoaService.obter(d.pessoaBId());
        LocalDate inicio = d.dataInicio();
        LocalDate fim = d.dataFim();
        if (inicio != null && fim != null && fim.isBefore(inicio)) {
            throw new NegocioException("O fim do relacionamento é anterior ao início.");
        }
        if (inicio != null && inicio.isAfter(LocalDate.now())) {
            throw new NegocioException("O início do relacionamento não pode estar no futuro.");
        }
        uniao.pessoaA = a;
        uniao.pessoaB = b;
        uniao.tipo = d.tipo() == null || d.tipo() == TipoUniao.OUTRO ? TipoUniao.CASAMENTO : d.tipo();
        uniao.dataInicio = inicio;
        uniao.dataFim = fim;
        uniao.motivoFim = fim == null && d.motivoFim() == null ? null : d.motivoFim();
        uniao.observacao = d.observacao() == null || d.observacao().isBlank() ? null : d.observacao().trim();
    }
}
