import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { BuscaPessoaComponent } from '../componentes/busca-pessoa';
import { ApiService } from '../core/api.service';
import { MotivoFimUniao, Pessoa, PessoaResumo, RelacaoDados, TipoRelacao, TipoUniao } from '../core/models';
import { SessaoService } from '../core/sessao.service';
import { MOTIVOS_FIM, TIPOS_UNIAO, mensagemDeErro, textoOuNulo } from '../core/util';

/** Liga duas pessoas que já estão na árvore: pai/mãe/filho(a) ou um relacionamento. */
@Component({
  selector: 'app-vinculo-form',
  imports: [FormsModule, RouterLink, BuscaPessoaComponent],
  template: `
    @if (pessoa(); as p) {
      <h1>Ligar {{ p.nomeCompleto }} a alguém já cadastrado</h1>

      @if (enviado(); as msg) {
        <div class="painel">
          <p class="sucesso">{{ msg }}</p>
          <div class="acoes">
            <a class="btn" [routerLink]="['/pessoa', p.id]">Voltar para {{ p.nomeCompleto }}</a>
            <a class="btn secundario" routerLink="/minhas-solicitacoes">Minhas solicitações</a>
          </div>
        </div>
      } @else {
        <form class="form painel" (ngSubmit)="enviar(p)">
          <label>{{ p.nomeCompleto }}…
            <select name="tipo" [(ngModel)]="tipo">
              <option value="PAI_DE">é o pai de</option>
              <option value="MAE_DE">é a mãe de</option>
              <option value="FILHO_DE">é filho(a) de</option>
              <option value="PARCEIRO_DE">teve um relacionamento com</option>
            </select>
          </label>
          <label><span class="obrigatorio">Pessoa</span>
            <app-busca-pessoa [(selecionada)]="alvo" [excluir]="[p.id]" />
          </label>

          @if (tipo === 'FILHO_DE') {
            <label>E o outro pai/mãe? <span class="dica">Opcional</span>
              <app-busca-pessoa [(selecionada)]="outroGenitor" [excluir]="[p.id]" />
            </label>
            @if (outroGenitor()) {
              <label>Qual era o relacionamento dos pais?
                <select name="tipoUniaoPais" [(ngModel)]="tipoUniaoPais">
                  @for (t of tiposUniao; track t.valor) { <option [value]="t.valor">{{ t.rotulo }}</option> }
                </select>
                <span class="dica">Usado só se os dois ainda não tiverem um relacionamento cadastrado.</span>
              </label>
            }
          }

          @if (tipo === 'PARCEIRO_DE') {
            <div class="linha">
              <label>Tipo de relacionamento
                <select name="tipoUniao" [(ngModel)]="uniao.tipo">
                  @for (t of tiposUniao; track t.valor) { <option [value]="t.valor">{{ t.rotulo }}</option> }
                </select>
              </label>
              <label>Início <input type="date" name="inicio" [(ngModel)]="uniao.dataInicio" /></label>
              <label>Fim <input type="date" name="fim" [(ngModel)]="uniao.dataFim" /></label>
              @if (uniao.dataFim) {
                <label>Motivo do fim
                  <select name="motivo" [(ngModel)]="uniao.motivoFim">
                    <option [ngValue]="null">—</option>
                    @for (m of motivosFim; track m.valor) { <option [value]="m.valor">{{ m.rotulo }}</option> }
                  </select>
                </label>
              }
            </div>
            <p class="dica">Vale para casamentos e também para relacionamentos passageiros — principalmente os que geraram filhos.</p>
          }

          @if (!sessao.admin()) {
            <label>De onde vem essa informação? <span class="dica">Opcional</span>
              <textarea name="obs" [(ngModel)]="observacao" maxlength="2000"></textarea>
            </label>
          }

          @if (erro()) { <p class="erro">{{ erro() }}</p> }
          <div class="acoes">
            <button class="btn" type="submit" [disabled]="!alvo() || enviando()">
              {{ enviando() ? 'Enviando…' : sessao.admin() ? 'Salvar' : 'Enviar para aprovação' }}
            </button>
            <a class="btn secundario" [routerLink]="['/pessoa', p.id]">Cancelar</a>
          </div>
        </form>
      }
    } @else if (erro()) {
      <p class="erro">{{ erro() }}</p>
    }
  `,
  styles: `.dica { font-weight: 400; color: var(--cinza); font-size: .82rem; }`,
})
export class VinculoFormPage {
  private api = inject(ApiService);
  private router = inject(Router);
  protected sessao = inject(SessaoService);

  readonly id = input.required<string>();
  /** Query params opcionais: ?tipo=PARCEIRO_DE&com=<id> */
  readonly tipoInicial = input<string | undefined>(undefined, { alias: 'tipo' });
  readonly com = input<string>();

  protected readonly pessoa = signal<Pessoa | null>(null);
  protected readonly erro = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly enviado = signal<string | null>(null);

  protected tipo: TipoRelacao = 'PARCEIRO_DE';
  protected readonly alvo = signal<PessoaResumo | null>(null);
  protected readonly outroGenitor = signal<PessoaResumo | null>(null);
  protected uniao: { tipo: TipoUniao; dataInicio: string | null; dataFim: string | null; motivoFim: MotivoFimUniao | null } =
    { tipo: 'CASAMENTO', dataInicio: null, dataFim: null, motivoFim: null };
  protected observacao = '';
  protected readonly tiposUniao = TIPOS_UNIAO;
  protected readonly motivosFim = MOTIVOS_FIM;
  protected tipoUniaoPais: TipoUniao = 'CASAMENTO';

  constructor() {
    effect(() => {
      const id = +this.id();
      untracked(() => this.iniciar(id));
    });
  }

  protected enviar(p: Pessoa): void {
    const alvo = this.alvo();
    if (!alvo) return;
    const relacao: RelacaoDados = { tipo: this.tipo, pessoaId: alvo.id };
    if (this.tipo === 'FILHO_DE') {
      relacao.outroGenitorId = this.outroGenitor()?.id ?? null;
      if (relacao.outroGenitorId) relacao.tipoUniao = this.tipoUniaoPais;
    }
    if (this.tipo === 'PARCEIRO_DE') {
      relacao.tipoUniao = this.uniao.tipo;
      relacao.dataInicio = this.uniao.dataInicio || null;
      relacao.dataFim = this.uniao.dataFim || null;
      relacao.motivoFim = this.uniao.dataFim ? this.uniao.motivoFim : null;
    }
    this.erro.set(null);
    this.enviando.set(true);
    this.api.solicitar('NOVO_VINCULO', { pessoaId: p.id, relacao }, textoOuNulo(this.observacao)).subscribe({
      next: (s) => {
        this.enviando.set(false);
        if (s.status === 'APROVADA') this.router.navigate(['/pessoa', p.id]);
        else this.enviado.set('Vínculo enviado para aprovação do administrador.');
      },
      error: (e) => {
        this.enviando.set(false);
        this.erro.set(mensagemDeErro(e));
      },
    });
  }

  private iniciar(id: number): void {
    this.enviado.set(null);
    this.alvo.set(null);
    this.outroGenitor.set(null);
    const tipo = this.tipoInicial();
    if (tipo && ['PAI_DE', 'MAE_DE', 'FILHO_DE', 'PARCEIRO_DE'].includes(tipo)) this.tipo = tipo as TipoRelacao;
    const com = this.com();
    if (com) {
      this.api.detalhe(+com).subscribe((d) => {
        const c = d.pessoa;
        this.alvo.set({
          id: c.id, nomeCompleto: c.nomeCompleto, apelido: c.apelido, sexo: c.sexo, dataNascimento: c.dataNascimento,
          falecido: c.falecido, dataFalecimento: c.dataFalecimento, fotoId: null,
        });
      });
    }
    this.api.detalhe(id).subscribe({
      next: (d) => this.pessoa.set(d.pessoa),
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }
}
