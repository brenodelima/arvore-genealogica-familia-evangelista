import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { BuscaPessoaComponent } from '../componentes/busca-pessoa';
import { ApiService } from '../core/api.service';
import { PessoaDados, PessoaDetalhe, PessoaResumo, RelacaoDados, Sexo, TipoUniao, MotivoFimUniao } from '../core/models';
import { SessaoService } from '../core/sessao.service';
import { MOTIVOS_FIM, SEXOS, TIPOS_UNIAO, mensagemDeErro, textoOuNulo } from '../core/util';

type Modo = 'adicionar' | 'editar' | 'nova';
/** Relação do NOVO familiar com a pessoa de referência. */
type Relacao = 'PAI' | 'MAE' | 'FILHO' | 'PARCEIRO';

/**
 * Formulário de familiar, em três situações:
 *  - adicionar: novo familiar ligado a alguém (pai, mãe, filho(a) ou parceiro(a) de...)
 *  - editar:    informações extras/correções (membro envia para aprovação; administrador grava direto)
 *  - nova/adicionar: familiar novo entra direto na árvore (membro aprovado ou administrador)
 *  - nova:      familiar sem ligação inicial (ex.: o primeiro da árvore)
 */
@Component({
  selector: 'app-pessoa-form',
  imports: [FormsModule, RouterLink, BuscaPessoaComponent],
  template: `
    <h1>{{ titulo() }}</h1>

    @if (enviado(); as msg) {
      <div class="painel">
        <p class="sucesso">{{ msg }}</p>
        <div class="acoes">
          @if (referencia(); as r) { <a class="btn" [routerLink]="['/pessoa', r.pessoa.id]">Voltar para {{ r.pessoa.nomeCompleto }}</a> }
          <a class="btn secundario" routerLink="/minhas-solicitacoes">Minhas solicitações</a>
        </div>
      </div>
    } @else if (pronto()) {
      <form class="form painel" (ngSubmit)="enviar()" #f="ngForm">
        @if (modo() === 'adicionar' && referencia(); as r) {
          <fieldset>
            <legend>Quem é o novo familiar para <b>{{ r.pessoa.nomeCompleto }}</b>?</legend>
            <div class="opcoes">
              @for (o of opcoesRelacao; track o.valor) {
                <label class="check"><input type="radio" name="relacao" [value]="o.valor" [(ngModel)]="relacao" (ngModelChange)="aoMudarRelacao()" /> {{ o.rotulo }}</label>
              }
            </div>

            @if (relacao === 'FILHO') {
              <label>Com quem {{ r.pessoa.nomeCompleto }} teve este filho(a)?
                <select name="outro" [(ngModel)]="outroGenitor">
                  @for (pc of parceiros(); track pc.id) { <option [value]="pc.id">{{ pc.nomeCompleto }}</option> }
                  <option value="buscar">Outra pessoa já cadastrada…</option>
                  <option value="">Não sei / não informado</option>
                </select>
              </label>
              @if (outroGenitor === 'buscar') {
                <label>Buscar o outro pai/mãe
                  <app-busca-pessoa [(selecionada)]="outroBuscado" [excluir]="[r.pessoa.id]" />
                  <span class="dica">Se a pessoa ainda não está na árvore, cadastre-a antes como parceiro(a) de {{ r.pessoa.nomeCompleto }}.</span>
                </label>
                <label>Qual era o relacionamento dos pais?
                  <select name="tipoUniaoPais" [(ngModel)]="tipoUniaoPais">
                    @for (t of tiposUniao; track t.valor) { <option [value]="t.valor">{{ t.rotulo }}</option> }
                  </select>
                  <span class="dica">Para quem não casou, escolha Namoro ou Relacionamento.</span>
                </label>
              }
            }

            @if (relacao === 'PARCEIRO') {
              <div class="linha">
                <label>Tipo de relacionamento
                  <select name="tipoUniao" [(ngModel)]="uniao.tipo">
                    @for (t of tiposUniao; track t.valor) { <option [value]="t.valor">{{ t.rotulo }}</option> }
                  </select>
                </label>
                <label>Início <input type="date" name="inicio" [(ngModel)]="uniao.dataInicio" /></label>
                <label>Fim <span class="dica">se terminou</span><input type="date" name="fim" [(ngModel)]="uniao.dataFim" /></label>
                @if (uniao.dataFim) {
                  <label>Motivo do fim
                    <select name="motivoFim" [(ngModel)]="uniao.motivoFim">
                      <option [ngValue]="null">—</option>
                      @for (m of motivosFim; track m.valor) { <option [value]="m.valor">{{ m.rotulo }}</option> }
                    </select>
                  </label>
                }
              </div>
            }
          </fieldset>
        }

        <label><span class="obrigatorio">Nome completo</span>
          <input name="nomeCompleto" [(ngModel)]="dados.nomeCompleto" required maxlength="200" />
        </label>
        <div class="linha">
          <label>Apelido <input name="apelido" [(ngModel)]="dados.apelido" maxlength="100" /></label>
          <label>Sexo
            <select name="sexo" [(ngModel)]="dados.sexo" [disabled]="sexoTravado()">
              @for (s of sexos; track s.valor) { <option [value]="s.valor">{{ s.rotulo }}</option> }
            </select>
          </label>
        </div>
        <div class="linha">
          <label>Data de nascimento <input type="date" name="nasc" [(ngModel)]="dados.dataNascimento" [max]="hoje" /></label>
          <label>Local de nascimento <input name="localNasc" [(ngModel)]="dados.localNascimento" maxlength="200" placeholder="Cidade - UF" /></label>
        </div>
        <label class="check"><input type="checkbox" name="falecido" [(ngModel)]="dados.falecido" /> Já faleceu</label>
        @if (dados.falecido) {
          <div class="linha">
            <label>Data de falecimento <input type="date" name="fal" [(ngModel)]="dados.dataFalecimento" [max]="hoje" /></label>
            <label>Local de falecimento <input name="localFal" [(ngModel)]="dados.localFalecimento" maxlength="200" /></label>
          </div>
        } @else {
          <label>Telefone <input type="tel" name="telefone" [(ngModel)]="dados.telefone" maxlength="30" /></label>
        }
        <label>História, curiosidades, profissão…
          <textarea name="bio" [(ngModel)]="dados.biografia" maxlength="4000"></textarea>
        </label>

        @if (modo() !== 'adicionar') {
          <div class="linha">
            <label>Pai <app-busca-pessoa [(selecionada)]="pai" [excluir]="idsExcluidos()" /></label>
            <label>Mãe <app-busca-pessoa [(selecionada)]="mae" [excluir]="idsExcluidos()" /></label>
          </div>
        }

        @if (!direto()) {
          <label>De onde vem essa informação? <span class="dica">Opcional — ajuda o administrador a conferir.</span>
            <textarea name="obs" [(ngModel)]="observacao" maxlength="2000"></textarea>
          </label>
        }

        @if (erro()) { <p class="erro">{{ erro() }}</p> }
        <div class="acoes">
          <button class="btn" type="submit" [disabled]="enviando() || f.invalid || (modo() === 'adicionar' && !relacao)">
            {{ enviando() ? 'Enviando…' : direto() ? 'Salvar' : 'Enviar para aprovação' }}
          </button>
          <button class="btn secundario" type="button" (click)="voltar()">Cancelar</button>
          @if (!direto()) { <span class="dica">O administrador confere antes de aparecer na árvore.</span> }
        </div>
      </form>
    } @else if (erro()) {
      <p class="erro">{{ erro() }}</p>
    }
  `,
  styles: `
    fieldset { border: 1px solid var(--borda); border-radius: 9px; padding: 12px 14px; display: grid; gap: 12px; }
    legend { padding: 0 6px; }
    .opcoes { display: flex; gap: 18px; flex-wrap: wrap; }
    .dica { font-weight: 400; color: var(--cinza); font-size: .8rem; }
  `,
})
export class PessoaFormPage {
  private api = inject(ApiService);
  private router = inject(Router);
  protected sessao = inject(SessaoService);

  readonly modo = input<Modo>('nova');
  /** Pessoa de referência (adicionar) ou a pessoa editada (editar). */
  readonly id = input<string>();
  /** Query params: ?relacao=PAI|MAE|FILHO|PARCEIRO&outro=<id do outro genitor> */
  readonly relacaoInicial = input<string | undefined>(undefined, { alias: 'relacao' });
  readonly outro = input<string>();

  protected readonly referencia = signal<PessoaDetalhe | null>(null);
  protected readonly pronto = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly enviado = signal<string | null>(null);

  protected dados: PessoaDados = PessoaFormPage.vazio();
  protected relacao: Relacao | null = null;
  protected outroGenitor = '';
  protected outroBuscado: PessoaResumo | null = null;
  protected uniao: { tipo: TipoUniao; dataInicio: string | null; dataFim: string | null; motivoFim: MotivoFimUniao | null } =
    { tipo: 'CASAMENTO', dataInicio: null, dataFim: null, motivoFim: null };
  /** Relacionamento dos pais, quando o outro genitor ainda não é parceiro(a) cadastrado(a). */
  protected tipoUniaoPais: TipoUniao = 'CASAMENTO';
  protected pai: PessoaResumo | null = null;
  protected mae: PessoaResumo | null = null;
  protected observacao = '';

  protected readonly sexos = SEXOS;
  protected readonly tiposUniao = TIPOS_UNIAO;
  protected readonly motivosFim = MOTIVOS_FIM;
  protected readonly hoje = new Date().toISOString().substring(0, 10);
  protected readonly opcoesRelacao: { valor: Relacao; rotulo: string }[] = [
    { valor: 'PAI', rotulo: 'Pai' },
    { valor: 'MAE', rotulo: 'Mãe' },
    { valor: 'FILHO', rotulo: 'Filho(a)' },
    { valor: 'PARCEIRO', rotulo: 'Cônjuge / parceiro(a)' },
  ];

  /** Administrador grava direto; membro envia solicitação. */
  /** Grava sem passar pelo administrador: tudo do administrador e o cadastro de familiar novo do membro. */
  protected readonly direto = computed(() => this.sessao.admin() || this.modo() !== 'editar');
  protected readonly parceiros = computed(() =>
    (this.referencia()?.unioes ?? []).map((u) => u.parceiro).filter((p): p is PessoaResumo => !!p),
  );
  protected readonly idsExcluidos = computed(() => (this.modo() === 'editar' && this.id() ? [+this.id()!] : []));
  protected readonly titulo = computed(() => {
    const nome = this.referencia()?.pessoa.nomeCompleto ?? '';
    switch (this.modo()) {
      case 'adicionar': return `Adicionar familiar de ${nome}`;
      case 'editar': return this.direto() ? `Editar ${nome}` : `Informações sobre ${nome}`;
      default: return 'Cadastrar familiar';
    }
  });

  constructor() {
    effect(() => {
      const modo = this.modo();
      const id = this.id();
      untracked(() => this.iniciar(modo, id));
    });
  }

  protected sexoTravado(): boolean {
    return this.modo() === 'adicionar' && (this.relacao === 'PAI' || this.relacao === 'MAE');
  }

  protected aoMudarRelacao(): void {
    if (this.relacao === 'PAI') this.dados.sexo = 'MASCULINO';
    if (this.relacao === 'MAE') this.dados.sexo = 'FEMININO';
  }

  protected voltar(): void {
    const id = this.id();
    this.router.navigate(id ? ['/pessoa', id] : ['/']);
  }

  protected enviar(): void {
    this.erro.set(null);
    const pessoa = this.montarPessoa();
    const ref = this.referencia();

    if (this.modo() === 'editar' && ref) {
      if (this.direto()) {
        this.executar(this.api.atualizarPessoa(ref.pessoa.id, pessoa), () => this.router.navigate(['/pessoa', ref.pessoa.id]));
      } else {
        this.executar(
          this.api.solicitar('ALTERACAO_PESSOA', { pessoaId: ref.pessoa.id, pessoa }, textoOuNulo(this.observacao)),
          () => this.enviado.set('Obrigado! Suas informações foram enviadas para o administrador aprovar.'),
        );
      }
      return;
    }

    let relacao: RelacaoDados | null = null;
    if (this.modo() === 'adicionar' && ref) {
      const relacaoMontada = this.montarRelacao(ref.pessoa.id);
      if (!relacaoMontada) return;
      relacao = relacaoMontada;
    }
    this.executar(this.api.solicitar('NOVA_PESSOA', { pessoa, relacao }, textoOuNulo(this.observacao)), (s) => {
      if (s.status === 'APROVADA' && s.pessoaCriadaId) {
        // Fica na página de quem acabou de ser cadastrado (voltar para o pai/mãe confundia e causava cadastros errados)
        this.router.navigate(['/pessoa', s.pessoaCriadaId]);
      } else {
        this.enviado.set(`Pronto! "${pessoa.nomeCompleto}" foi enviado(a) para aprovação do administrador.`);
      }
    });
  }

  private montarRelacao(referenciaId: number): RelacaoDados | null {
    switch (this.relacao) {
      case 'PAI': return { tipo: 'PAI_DE', pessoaId: referenciaId };
      case 'MAE': return { tipo: 'MAE_DE', pessoaId: referenciaId };
      case 'PARCEIRO':
        return {
          tipo: 'PARCEIRO_DE', pessoaId: referenciaId, tipoUniao: this.uniao.tipo,
          dataInicio: this.uniao.dataInicio || null, dataFim: this.uniao.dataFim || null,
          motivoFim: this.uniao.dataFim ? this.uniao.motivoFim : null,
        };
      case 'FILHO': {
        let outro: number | null = null;
        if (this.outroGenitor === 'buscar') {
          if (!this.outroBuscado) {
            this.erro.set('Escolha o outro pai/mãe na busca, ou marque "Não sei".');
            return null;
          }
          outro = this.outroBuscado.id;
          return { tipo: 'FILHO_DE', pessoaId: referenciaId, outroGenitorId: outro, tipoUniao: this.tipoUniaoPais };
        } else if (this.outroGenitor) {
          outro = +this.outroGenitor;
        }
        return { tipo: 'FILHO_DE', pessoaId: referenciaId, outroGenitorId: outro };
      }
      default:
        this.erro.set('Escolha o parentesco.');
        return null;
    }
  }

  private montarPessoa(): PessoaDados {
    const d = this.dados;
    const adicionar = this.modo() === 'adicionar';
    return {
      nomeCompleto: d.nomeCompleto.trim(),
      apelido: textoOuNulo(d.apelido),
      sexo: d.sexo,
      dataNascimento: d.dataNascimento || null,
      localNascimento: textoOuNulo(d.localNascimento),
      falecido: d.falecido,
      dataFalecimento: d.falecido ? d.dataFalecimento || null : null,
      localFalecimento: d.falecido ? textoOuNulo(d.localFalecimento) : null,
      telefone: d.falecido ? null : textoOuNulo(d.telefone),
      biografia: textoOuNulo(d.biografia),
      paiId: adicionar ? null : (this.pai?.id ?? null),
      maeId: adicionar ? null : (this.mae?.id ?? null),
    };
  }

  private executar<T>(chamada: Observable<T>, sucesso: (r: T) => void): void {
    this.enviando.set(true);
    chamada.subscribe({
      next: (r) => {
        this.enviando.set(false);
        sucesso(r);
      },
      error: (e) => {
        this.enviando.set(false);
        this.erro.set(mensagemDeErro(e));
      },
    });
  }

  private iniciar(modo: Modo, id: string | undefined): void {
    this.pronto.set(false);
    this.enviado.set(null);
    this.dados = PessoaFormPage.vazio();
    this.pai = this.mae = this.outroBuscado = null;
    this.observacao = '';
    if (!id || modo === 'nova') {
      this.referencia.set(null);
      this.pronto.set(true);
      return;
    }
    this.api.detalhe(+id).subscribe({
      next: (d) => {
        this.referencia.set(d);
        if (modo === 'editar') {
          const p = d.pessoa;
          this.dados = {
            nomeCompleto: p.nomeCompleto, apelido: p.apelido, sexo: p.sexo, dataNascimento: p.dataNascimento,
            localNascimento: p.localNascimento, falecido: p.falecido, dataFalecimento: p.dataFalecimento,
            localFalecimento: p.localFalecimento, telefone: p.telefone, biografia: p.biografia,
            paiId: p.paiId, maeId: p.maeId,
          };
          this.pai = d.pai;
          this.mae = d.mae;
        } else {
          const inicial = this.relacaoInicial();
          this.relacao = (['PAI', 'MAE', 'FILHO', 'PARCEIRO'] as Relacao[]).includes(inicial as Relacao) ? (inicial as Relacao) : null;
          this.aoMudarRelacao();
          this.outroGenitor = this.outro() ?? (this.parceiros()[0]?.id?.toString() ?? '');
        }
        this.pronto.set(true);
      },
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }

  private static vazio(): PessoaDados {
    return {
      nomeCompleto: '', apelido: null, sexo: 'NAO_INFORMADO' as Sexo, dataNascimento: null, localNascimento: null,
      falecido: false, dataFalecimento: null, localFalecimento: null, telefone: null, biografia: null, paiId: null, maeId: null,
    };
  }
}
