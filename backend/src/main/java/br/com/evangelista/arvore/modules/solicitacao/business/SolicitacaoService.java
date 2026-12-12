package br.com.evangelista.arvore.modules.solicitacao.business;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Event;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Validator;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import br.com.evangelista.arvore.core.exception.NaoEncontradoException;
import br.com.evangelista.arvore.core.exception.NegocioException;
import br.com.evangelista.arvore.core.security.UsuarioLogado;
import br.com.evangelista.arvore.modules.aviso.PendenciaCriada;
import br.com.evangelista.arvore.modules.foto.domain.Foto;
import br.com.evangelista.arvore.modules.pessoa.business.PessoaService;
import br.com.evangelista.arvore.modules.pessoa.business.PessoaService.Papel;
import br.com.evangelista.arvore.modules.pessoa.domain.Pessoa;
import br.com.evangelista.arvore.modules.pessoa.domain.Sexo;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaDados;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResponse;
import br.com.evangelista.arvore.modules.pessoa.dto.PessoaResumo;
import br.com.evangelista.arvore.modules.solicitacao.domain.OperacaoCorrecao;
import br.com.evangelista.arvore.modules.solicitacao.domain.Solicitacao;
import br.com.evangelista.arvore.modules.solicitacao.domain.StatusSolicitacao;
import br.com.evangelista.arvore.modules.solicitacao.domain.TipoSolicitacao;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.AlteracaoPessoaDados;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.CorrecaoVinculoDados;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.ExclusaoPessoaDados;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.NovaPessoaDados;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.RelacaoDados;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.SolicitacaoRequest;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.SolicitacaoResponse;
import br.com.evangelista.arvore.modules.solicitacao.dto.SolicitacaoDtos.VinculoDados;
import br.com.evangelista.arvore.modules.uniao.business.UniaoService;
import br.com.evangelista.arvore.modules.uniao.domain.TipoUniao;
import br.com.evangelista.arvore.modules.uniao.domain.Uniao;
import br.com.evangelista.arvore.modules.uniao.dto.UniaoDados;
import br.com.evangelista.arvore.modules.usuario.domain.Usuario;

/**
 * Pedidos de mudança na árvore. Pedidos do administrador são aplicados na hora. De membros aprovados,
 * o cadastro de um familiar novo também entra na hora (só acrescenta à árvore); alterar, ligar pessoas já
 * cadastradas e excluir ficam aguardando o administrador aprovar. Os dados são validados no envio e de
 * novo na aprovação, porque a árvore pode ter mudado nesse meio tempo.
 */
@ApplicationScoped
@Transactional
public class SolicitacaoService {

    @Inject
    UsuarioLogado usuarioLogado;

    @Inject
    ObjectMapper mapper;

    @Inject
    Validator validator;

    @Inject
    PessoaService pessoaService;

    @Inject
    UniaoService uniaoService;

    @Inject
    Event<PendenciaCriada> pendencias;

    public SolicitacaoResponse criar(SolicitacaoRequest req) {
        Usuario autor = usuarioLogado.exigirAprovado();
        Object dados = converter(req.tipo(), req.dados());

        Solicitacao s = new Solicitacao();
        s.tipo = req.tipo();
        s.autor = autor;
        s.dados = paraJson(dados);
        s.observacao = req.observacao() == null || req.observacao().isBlank() ? null : req.observacao().trim();
        s.pessoaReferencia = referencia(dados);
        s.resumo = limitar(resumo(dados), 500);
        s.status = StatusSolicitacao.PENDENTE;
        s.persist();

        if (autor.ehAdmin()) {
            aplicar(s, dados, autor, "Aplicada diretamente pelo administrador.");
        } else if (s.tipo == TipoSolicitacao.NOVA_PESSOA) {
            aplicar(s, dados, null, "Cadastrado direto na árvore por membro da família.");
        } else {
            pendencias.fire(PendenciaCriada.SOLICITACAO);
        }
        return resposta(s);
    }

    public List<SolicitacaoResponse> minhas() {
        Usuario usuario = usuarioLogado.exigirAprovado();
        return Solicitacao.<Solicitacao>list("autor.id = ?1 order by criadoEm desc", usuario.id)
                .stream().map(this::resposta).toList();
    }

    public List<SolicitacaoResponse> listar(StatusSolicitacao status) {
        usuarioLogado.exigirAdmin();
        List<Solicitacao> lista = status == null
                ? Solicitacao.list("order by criadoEm desc")
                : Solicitacao.list("status = ?1 order by criadoEm", status);
        return lista.stream().map(this::resposta).toList();
    }

    public SolicitacaoResponse aprovar(Long id, String resposta) {
        Usuario admin = usuarioLogado.exigirAdmin();
        Solicitacao s = pendente(id);
        Object dados = converter(s.tipo, lerJson(s.dados));
        aplicar(s, dados, admin, resposta);
        return resposta(s);
    }

    public SolicitacaoResponse rejeitar(Long id, String resposta) {
        Usuario admin = usuarioLogado.exigirAdmin();
        Solicitacao s = pendente(id);
        s.status = StatusSolicitacao.REJEITADA;
        s.resposta = resposta == null || resposta.isBlank() ? null : resposta.trim();
        s.analisadoPor = admin;
        s.analisadoEm = LocalDateTime.now();
        return resposta(s);
    }

    public long quantidadePendente() {
        return Solicitacao.count("status", StatusSolicitacao.PENDENTE);
    }

    // ------------------------------------------------------------------ aplicação

    /** admin null: cadastro de membro que entra direto, sem análise. */
    private void aplicar(Solicitacao s, Object dados, Usuario admin, String resposta) {
        if (dados instanceof NovaPessoaDados nova) {
            PessoaDados pessoa = ajustarSexoPelaRelacao(nova.pessoa(), nova.relacao());
            Pessoa criada = pessoaService.criar(pessoa);
            if (nova.relacao() != null) {
                vincular(criada, nova.relacao());
            }
            s.pessoaCriada = criada;
        } else if (dados instanceof AlteracaoPessoaDados alteracao) {
            pessoaService.atualizar(alteracao.pessoaId(), alteracao.pessoa());
        } else if (dados instanceof VinculoDados vinculo) {
            vincular(pessoaService.obter(vinculo.pessoaId()), vinculo.relacao());
        } else if (dados instanceof CorrecaoVinculoDados correcao) {
            corrigir(correcao);
        } else if (dados instanceof ExclusaoPessoaDados exclusao) {
            // A solicitação deixa de apontar para a pessoa antes de ela sumir (o resumo guarda o nome)
            s.pessoaReferencia = null;
            pessoaService.excluir(exclusao.pessoaId());
        }
        s.status = StatusSolicitacao.APROVADA;
        s.analisadoPor = admin;
        s.analisadoEm = LocalDateTime.now();
        s.resposta = resposta == null || resposta.isBlank() ? null : resposta.trim();
    }

    private void corrigir(CorrecaoVinculoDados c) {
        switch (c.operacao()) {
            case TROCAR_PAI, TROCAR_MAE -> {
                Pessoa pessoa = pessoaService.obter(c.pessoaId());
                Pessoa novo = c.outroId() == null ? null : pessoaService.obter(c.outroId());
                pessoaService.trocarGenitor(pessoa, novo, c.operacao() == OperacaoCorrecao.TROCAR_PAI ? Papel.PAI : Papel.MAE);
            }
            case REMOVER_FILHO -> {
                Pessoa filho = pessoaService.obter(c.pessoaId());
                if (filho.pai != null && filho.pai.id.equals(c.outroId())) {
                    filho.pai = null;
                } else if (filho.mae != null && filho.mae.id.equals(c.outroId())) {
                    filho.mae = null;
                } else {
                    throw new NegocioException(filho.nomeCompleto + " já não está como filho(a) de " + nome(c.outroId()) + ".");
                }
            }
            case REMOVER_RELACIONAMENTO -> uniaoService.excluir(c.uniaoId());
            case MUDAR_TIPO_RELACIONAMENTO -> uniaoService.obter(c.uniaoId()).tipo = c.tipoUniao();
            case MOVER_FOTO -> {
                Foto foto = fotoDaCorrecao(c);
                Pessoa destino = pessoaService.obter(c.outroId());
                conferirEspacoParaFoto(destino);
                foto.pessoa = destino;
            }
        }
    }

    /** Confere os campos que cada correção precisa e que ela muda alguma coisa. */
    private void conferirCorrecao(CorrecaoVinculoDados c) {
        switch (c.operacao()) {
            case TROCAR_PAI, TROCAR_MAE -> {
                Pessoa pessoa = obrigatoria(c.pessoaId());
                conferirPessoas(c.outroId());
                if (c.pessoaId().equals(c.outroId())) {
                    throw new NegocioException("Uma pessoa não pode ser pai ou mãe de si mesma.");
                }
                Pessoa atual = c.operacao() == OperacaoCorrecao.TROCAR_PAI ? pessoa.pai : pessoa.mae;
                if (java.util.Objects.equals(atual == null ? null : atual.id, c.outroId())) {
                    throw new NegocioException("Nada muda: já está assim.");
                }
            }
            case REMOVER_FILHO -> {
                Pessoa filho = obrigatoria(c.pessoaId());
                obrigatoria(c.outroId());
                boolean ehGenitor = (filho.pai != null && filho.pai.id.equals(c.outroId()))
                        || (filho.mae != null && filho.mae.id.equals(c.outroId()));
                if (!ehGenitor) {
                    throw new NegocioException(filho.nomeCompleto + " não está como filho(a) de " + nome(c.outroId()) + ".");
                }
            }
            case MOVER_FOTO -> {
                Foto foto = fotoDaCorrecao(c);
                Pessoa destino = obrigatoria(c.outroId());
                if (foto.pessoa.id.equals(destino.id)) {
                    throw new NegocioException("A foto já está em " + destino.nomeCompleto + ".");
                }
                conferirEspacoParaFoto(destino);
            }
            case REMOVER_RELACIONAMENTO, MUDAR_TIPO_RELACIONAMENTO -> {
                if (c.uniaoId() == null || Uniao.findById(c.uniaoId()) == null) {
                    throw new NegocioException("Relacionamento não encontrado.");
                }
                if (c.operacao() == OperacaoCorrecao.MUDAR_TIPO_RELACIONAMENTO) {
                    if (c.tipoUniao() == null || c.tipoUniao() == TipoUniao.OUTRO) {
                        throw new NegocioException("Escolha o tipo do relacionamento.");
                    }
                    if (Uniao.<Uniao>findById(c.uniaoId()).tipo == c.tipoUniao()) {
                        throw new NegocioException("Nada muda: o relacionamento já é desse tipo.");
                    }
                }
            }
        }
    }

    private static Foto fotoDaCorrecao(CorrecaoVinculoDados c) {
        Foto foto = c.fotoId() == null ? null : Foto.findById(c.fotoId());
        if (foto == null) {
            throw new NegocioException("Foto não encontrada.");
        }
        return foto;
    }

    private static void conferirEspacoParaFoto(Pessoa destino) {
        if (Foto.count("pessoa.id", destino.id) >= Foto.MAXIMO_POR_PESSOA) {
            throw new NegocioException(destino.nomeCompleto + " já tem " + Foto.MAXIMO_POR_PESSOA
                    + " fotos. Remova uma dela antes de trazer esta.");
        }
    }

    private Pessoa obrigatoria(Long id) {
        if (id == null) {
            throw new NegocioException("Informe a pessoa.");
        }
        Pessoa p = Pessoa.findById(id);
        if (p == null) {
            throw new NegocioException("A pessoa " + id + " não está cadastrada na árvore.");
        }
        return p;
    }

    private String resumoCorrecao(CorrecaoVinculoDados c) {
        return switch (c.operacao()) {
            case TROCAR_PAI, TROCAR_MAE -> {
                boolean pai = c.operacao() == OperacaoCorrecao.TROCAR_PAI;
                Pessoa pessoa = Pessoa.findById(c.pessoaId());
                Pessoa atual = pai ? pessoa.pai : pessoa.mae;
                String papel = pai ? "o pai" : "a mãe";
                if (c.outroId() == null) {
                    yield "Remover " + papel + " de " + pessoa.nomeCompleto + " (" + atual.nomeCompleto + ")";
                }
                if (atual == null) {
                    yield "Definir " + nome(c.outroId()) + " como " + (pai ? "pai" : "mãe") + " de " + pessoa.nomeCompleto;
                }
                yield "Trocar " + papel + " de " + pessoa.nomeCompleto + ": " + atual.nomeCompleto + " → " + nome(c.outroId());
            }
            case REMOVER_FILHO -> nome(c.pessoaId()) + " não é filho(a) de " + nome(c.outroId());
            case REMOVER_RELACIONAMENTO -> "Remover o relacionamento entre " + casal(c.uniaoId());
            case MUDAR_TIPO_RELACIONAMENTO -> "Mudar o relacionamento entre " + casal(c.uniaoId()) + " para "
                    + rotuloUniao(c.tipoUniao());
            case MOVER_FOTO -> "Mover a foto de " + Foto.<Foto>findById(c.fotoId()).pessoa.nomeCompleto + " para "
                    + nome(c.outroId());
        };
    }

    private static String casal(Long uniaoId) {
        Uniao u = Uniao.findById(uniaoId);
        return u.pessoaA.nomeCompleto + " e " + u.pessoaB.nomeCompleto;
    }

    private static String rotuloUniao(TipoUniao tipo) {
        return switch (tipo) {
            case UNIAO_ESTAVEL -> "união estável";
            case NAMORO -> "namoro";
            case RELACIONAMENTO_EVENTUAL -> "relacionamento eventual";
            default -> "relacionamento";
        };
    }

    /** "sujeito é [relacao.tipo] de [relacao.pessoaId]". */
    private void vincular(Pessoa sujeito, RelacaoDados relacao) {
        Pessoa alvo = pessoaService.obter(relacao.pessoaId());
        if (alvo.id.equals(sujeito.id)) {
            throw new NegocioException("Uma pessoa não pode ter parentesco com ela mesma.");
        }
        switch (relacao.tipo()) {
            case PAI_DE -> {
                definirSexoSeDesconhecido(sujeito, Sexo.MASCULINO);
                pessoaService.definirGenitor(alvo, sujeito, Papel.PAI);
            }
            case MAE_DE -> {
                definirSexoSeDesconhecido(sujeito, Sexo.FEMININO);
                pessoaService.definirGenitor(alvo, sujeito, Papel.MAE);
            }
            case FILHO_DE -> {
                Pessoa outro = relacao.outroGenitorId() == null ? null : pessoaService.obter(relacao.outroGenitorId());
                Papel papel = papelDoGenitor(alvo, outro);
                pessoaService.definirGenitor(sujeito, alvo, papel);
                if (outro != null) {
                    if (outro.id.equals(alvo.id) || outro.id.equals(sujeito.id)) {
                        throw new NegocioException("O outro pai/mãe precisa ser uma terceira pessoa.");
                    }
                    Papel papelOutro = papel == Papel.PAI ? Papel.MAE : Papel.PAI;
                    definirSexoSeDesconhecido(outro, papelOutro == Papel.PAI ? Sexo.MASCULINO : Sexo.FEMININO);
                    pessoaService.definirGenitor(sujeito, outro, papelOutro);
                    // Pais que ainda não tinham um relacionamento cadastrado: cria o informado (namoro, casamento...)
                    if (relacao.tipoUniao() != null && !temRelacionamento(alvo, outro)) {
                        uniaoService.criar(new UniaoDados(alvo.id, outro.id, relacao.tipoUniao(), null, null, null, null));
                    }
                }
            }
            case PARCEIRO_DE -> uniaoService.criar(new UniaoDados(sujeito.id, alvo.id, relacao.tipoUniao(),
                    relacao.dataInicio(), relacao.dataFim(), relacao.motivoFim(), null));
        }
    }

    private static boolean temRelacionamento(Pessoa a, Pessoa b) {
        return Uniao.daPessoa(a.id).stream().anyMatch(u -> u.parceiroDe(a.id).id.equals(b.id));
    }

    /** Em "filho de X", X é pai ou mãe conforme o sexo cadastrado (ou o oposto do outro genitor). */
    private Papel papelDoGenitor(Pessoa genitor, Pessoa outro) {
        if (genitor.sexo == Sexo.MASCULINO) {
            return Papel.PAI;
        }
        if (genitor.sexo == Sexo.FEMININO) {
            return Papel.MAE;
        }
        if (outro != null && outro.sexo != Sexo.NAO_INFORMADO) {
            Papel papel = outro.sexo == Sexo.MASCULINO ? Papel.MAE : Papel.PAI;
            genitor.sexo = papel == Papel.PAI ? Sexo.MASCULINO : Sexo.FEMININO;
            return papel;
        }
        throw new NegocioException("Informe o sexo de " + genitor.nomeCompleto
                + " para saber se é o pai ou a mãe.");
    }

    private static void definirSexoSeDesconhecido(Pessoa pessoa, Sexo sexo) {
        if (pessoa.sexo == null || pessoa.sexo == Sexo.NAO_INFORMADO) {
            pessoa.sexo = sexo;
        }
    }

    /** Quem é cadastrado como "pai de"/"mãe de" já nasce com o sexo correspondente. */
    private static PessoaDados ajustarSexoPelaRelacao(PessoaDados p, RelacaoDados relacao) {
        if (relacao == null || (p.sexo() != null && p.sexo() != Sexo.NAO_INFORMADO)) {
            return p;
        }
        Sexo sexo = switch (relacao.tipo()) {
            case PAI_DE -> Sexo.MASCULINO;
            case MAE_DE -> Sexo.FEMININO;
            default -> p.sexo();
        };
        return new PessoaDados(p.nomeCompleto(), p.apelido(), sexo, p.dataNascimento(), p.localNascimento(),
                p.falecido(), p.dataFalecimento(), p.localFalecimento(), p.telefone(), p.biografia(),
                p.paiId(), p.maeId());
    }

    // ------------------------------------------------------------------ leitura e validação dos dados

    private Object converter(TipoSolicitacao tipo, JsonNode json) {
        if (tipo == null || json == null || json.isNull()) {
            throw new NegocioException("Solicitação sem dados.");
        }
        Class<?> classe = switch (tipo) {
            case NOVA_PESSOA -> NovaPessoaDados.class;
            case ALTERACAO_PESSOA -> AlteracaoPessoaDados.class;
            case NOVO_VINCULO -> VinculoDados.class;
            case EXCLUSAO_PESSOA -> ExclusaoPessoaDados.class;
            case CORRECAO_VINCULO -> CorrecaoVinculoDados.class;
        };
        Object dados;
        try {
            dados = mapper.treeToValue(json, classe);
        } catch (JsonProcessingException | IllegalArgumentException e) {
            throw new NegocioException("Os dados da solicitação estão em formato inválido.");
        }
        Set<ConstraintViolation<Object>> erros = validator.validate(dados);
        if (!erros.isEmpty()) {
            throw new ConstraintViolationException(erros);
        }
        // Confere que as pessoas citadas existem
        if (dados instanceof NovaPessoaDados nova) {
            conferirPessoas(nova.pessoa().paiId(), nova.pessoa().maeId());
            conferirRelacao(nova.relacao());
        } else if (dados instanceof AlteracaoPessoaDados alteracao) {
            conferirPessoas(alteracao.pessoaId(), alteracao.pessoa().paiId(), alteracao.pessoa().maeId());
        } else if (dados instanceof VinculoDados vinculo) {
            conferirPessoas(vinculo.pessoaId());
            conferirRelacao(vinculo.relacao());
            if (vinculo.pessoaId().equals(vinculo.relacao().pessoaId())) {
                throw new NegocioException("Escolha duas pessoas diferentes para o vínculo.");
            }
        } else if (dados instanceof ExclusaoPessoaDados exclusao) {
            conferirPessoas(exclusao.pessoaId());
        } else if (dados instanceof CorrecaoVinculoDados correcao) {
            conferirCorrecao(correcao);
        }
        return dados;
    }

    private void conferirRelacao(RelacaoDados relacao) {
        if (relacao != null) {
            conferirPessoas(relacao.pessoaId(), relacao.outroGenitorId());
        }
    }

    private void conferirPessoas(Long... ids) {
        for (Long id : ids) {
            if (id != null && Pessoa.findById(id) == null) {
                throw new NegocioException("A pessoa " + id + " não está cadastrada na árvore.");
            }
        }
    }

    private Pessoa referencia(Object dados) {
        Long id = null;
        if (dados instanceof NovaPessoaDados nova && nova.relacao() != null) {
            id = nova.relacao().pessoaId();
        } else if (dados instanceof AlteracaoPessoaDados alteracao) {
            id = alteracao.pessoaId();
        } else if (dados instanceof VinculoDados vinculo) {
            id = vinculo.pessoaId();
        } else if (dados instanceof ExclusaoPessoaDados exclusao) {
            id = exclusao.pessoaId();
        } else if (dados instanceof CorrecaoVinculoDados correcao) {
            id = correcao.fotoId() != null ? Foto.<Foto>findById(correcao.fotoId()).pessoa.id
                    : correcao.pessoaId() != null ? correcao.pessoaId()
                    : correcao.uniaoId() == null ? null : Uniao.<Uniao>findById(correcao.uniaoId()).pessoaA.id;
        }
        return id == null ? null : Pessoa.findById(id);
    }

    private String resumo(Object dados) {
        if (dados instanceof NovaPessoaDados nova) {
            String texto = "Novo familiar: " + nova.pessoa().nomeCompleto().trim();
            return nova.relacao() == null ? texto : texto + " (" + descrever(nova.relacao()) + ")";
        }
        if (dados instanceof AlteracaoPessoaDados alteracao) {
            return "Informações sobre " + nome(alteracao.pessoaId());
        }
        if (dados instanceof ExclusaoPessoaDados exclusao) {
            return "Excluir " + nome(exclusao.pessoaId()) + " da árvore";
        }
        if (dados instanceof CorrecaoVinculoDados correcao) {
            return resumoCorrecao(correcao);
        }
        VinculoDados vinculo = (VinculoDados) dados;
        return nome(vinculo.pessoaId()) + " é " + descrever(vinculo.relacao());
    }

    private String descrever(RelacaoDados r) {
        String alvo = nome(r.pessoaId());
        return switch (r.tipo()) {
            case PAI_DE -> "pai de " + alvo;
            case MAE_DE -> "mãe de " + alvo;
            case FILHO_DE -> "filho(a) de " + alvo + (r.outroGenitorId() == null ? "" : " e " + nome(r.outroGenitorId()));
            case PARCEIRO_DE -> "parceiro(a) de " + alvo;
        };
    }

    private String nome(Long pessoaId) {
        Pessoa p = Pessoa.findById(pessoaId);
        return p == null ? "#" + pessoaId : p.nomeCompleto;
    }

    private Solicitacao pendente(Long id) {
        Solicitacao s = Solicitacao.findById(id);
        if (s == null) {
            throw new NaoEncontradoException("Solicitação " + id + " não encontrada.");
        }
        if (s.status != StatusSolicitacao.PENDENTE) {
            throw new NegocioException("Esta solicitação já foi analisada.");
        }
        return s;
    }

    private SolicitacaoResponse resposta(Solicitacao s) {
        PessoaResponse atual = s.tipo == TipoSolicitacao.ALTERACAO_PESSOA
                && s.status == StatusSolicitacao.PENDENTE && s.pessoaReferencia != null
                ? PessoaResponse.de(s.pessoaReferencia)
                : null;
        return new SolicitacaoResponse(s.id, s.tipo, s.status, s.resumo, lerJson(s.dados), s.observacao,
                s.resposta, s.autor.id, s.autor.nomeCompleto, s.autor.email, PessoaResumo.de(s.pessoaReferencia),
                atual, s.pessoaCriada == null ? null : s.pessoaCriada.id,
                s.analisadoPor == null ? null : s.analisadoPor.nomeCompleto, s.criadoEm, s.analisadoEm);
    }

    private String paraJson(Object dados) {
        try {
            return mapper.writeValueAsString(dados);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private JsonNode lerJson(String json) {
        try {
            return mapper.readTree(json);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Dados da solicitação corrompidos", e);
        }
    }

    private static String limitar(String texto, int tamanho) {
        return texto.length() <= tamanho ? texto : texto.substring(0, tamanho - 1) + "…";
    }
}
