import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { BuscaPessoaComponent } from '../componentes/busca-pessoa';
import { CartaoPessoaComponent } from '../componentes/cartao-pessoa';
import { ApiService } from '../core/api.service';
import { PessoaDetalhe, PessoaResumo, Solicitacao, TipoUniao, UniaoNo } from '../core/models';
import { SessaoService } from '../core/sessao.service';
import { TIPOS_UNIAO, mensagemDeErro, rotuloUniao, textoOuNulo } from '../core/util';

type Operacao = 'TROCAR_PAI' | 'TROCAR_MAE' | 'REMOVER_FILHO' | 'REMOVER_RELACIONAMENTO' | 'MUDAR_TIPO_RELACIONAMENTO';

interface Correcao {
  operacao: Operacao;
  pessoaId?: number;
  outroId?: number | null;
  uniaoId?: number;
  tipoUniao?: TipoUniao;
}

/**
 * Corrigir vínculos cadastrados errado: trocar ou tirar o pai/mãe, dizer que alguém não é filho(a),
 * mudar o tipo de um relacionamento ou removê-lo. O administrador corrige na hora; o membro envia o pedido
 * para o administrador aprovar.
 */
@Component({
  selector: 'app-corrigir-vinculos',
  imports: [FormsModule, RouterLink, BuscaPessoaComponent, CartaoPessoaComponent],
  template: `
    @if (detalhe(); as d) {
      <div class="titulo-pagina">
        <div>
          <h1>Corrigir vínculos</h1>
          <p>De <b>{{ d.pessoa.nomeCompleto }}</b>. Use quando um pai, mãe, filho ou relacionamento foi ligado errado.</p>
        </div>
        <a class="btn secundario" [routerLink]="['/pessoa', d.pessoa.id]">Voltar para a página</a>
      </div>

      @if (!sessao.admin()) {
        <section class="painel aviso">
          <p><b>Suas correções vão para o administrador aprovar</b> antes de mudar a árvore.</p>
          <label>Por que corrigir? <span class="dica">Opcional — ajuda o administrador a conferir.</span>
            <input name="motivo" [(ngModel)]="motivo" maxlength="2000" placeholder="Ex.: o pai certo é o tio Zé; ela é neta, não filha" />
          </label>
        </section>
      }
      @if (mensagem()) { <p class="sucesso">{{ mensagem() }}</p> }
      @if (erro()) { <p class="erro">{{ erro() }}</p> }

      <!-- Pai e mãe -->
      <section class="painel">
        <h2>Pai e mãe</h2>
        @for (g of genitores(d); track g.operacao) {
          <div class="linha-vinculo">
            <span class="papel">{{ g.rotulo }}</span>
            <div class="quem">
              @if (g.atual) {
                <app-cartao-pessoa [pessoa]="g.atual" [pequeno]="true" (selecionar)="abrir($event)" />
              } @else {
                <span class="vazio">Não informado(a)</span>
              }
            </div>
            <div class="acoes">
              @if (trocando() === g.operacao) {
                <app-busca-pessoa class="busca" [(selecionada)]="escolhido" [placeholder]="'Quem é ' + (g.operacao === 'TROCAR_PAI' ? 'o pai' : 'a mãe') + '?'" [excluir]="[d.pessoa.id]" />
                <button class="btn pequeno" [disabled]="!escolhido() || enviando()" (click)="trocarGenitor(g.operacao)">Confirmar</button>
                <button class="btn secundario pequeno" (click)="trocando.set(null)">Cancelar</button>
              } @else {
                <button class="btn secundario pequeno" (click)="comecarTroca(g.operacao)">{{ g.atual ? 'Trocar' : 'Informar' }}</button>
                @if (g.atual) {
                  <button class="btn perigo pequeno" [disabled]="enviando()" (click)="removerGenitor(g.operacao, g.atual)">Remover</button>
                }
              }
            </div>
          </div>
        }
        <p class="dica">Ex.: se alguém foi cadastrado como filho mas é neto, troque o pai/mãe dele pelo filho certo.</p>
      </section>

      <!-- Relacionamentos e filhos -->
      <section class="painel">
        <h2>Relacionamentos e filhos</h2>
        @for (u of d.unioes; track $index) {
          <div class="uniao">
            <div class="cab">
              @if (u.parceiro) {
                <app-cartao-pessoa [pessoa]="u.parceiro" [pequeno]="true" (selecionar)="abrir($event)" />
                @if (u.uniaoId) {
                  <div class="acoes">
                    <select [ngModel]="u.tipo" (ngModelChange)="mudarTipo(u, $event)" [disabled]="enviando()" aria-label="Tipo do relacionamento">
                      @for (t of tipos; track t.valor) { <option [value]="t.valor">{{ t.rotulo }}</option> }
                      @if (u.tipo && !tipoOferecido(u.tipo)) { <option [value]="u.tipo">{{ rotuloUniao(u.tipo) }}</option> }
                    </select>
                    <button class="btn perigo pequeno" [disabled]="enviando()" (click)="removerRelacionamento(u, d)">Remover relacionamento</button>
                  </div>
                } @else {
                  <span class="vazio">Relacionamento não cadastrado — aparece só pelos filhos em comum.</span>
                }
              } @else {
                <span class="vazio">Filhos com o outro pai/mãe não informado</span>
              }
            </div>
            @if (u.filhos.length) {
              <ul class="filhos">
                @for (f of u.filhos; track f.pessoa.id) {
                  <li>
                    <app-cartao-pessoa [pessoa]="f.pessoa" [pequeno]="true" (selecionar)="abrir($event)" />
                    <div class="acoes">
                      <button class="btn perigo pequeno" [disabled]="enviando()" (click)="removerFilho(f.pessoa, d)">
                        Não é {{ f.pessoa.sexo === 'FEMININO' ? 'filha' : f.pessoa.sexo === 'MASCULINO' ? 'filho' : 'filho(a)' }} de {{ primeiroNome(d.pessoa.nomeCompleto) }}
                      </button>
                      <a class="btn secundario pequeno" [routerLink]="['/pessoa', f.pessoa.id, 'corrigir']">Corrigir os pais de {{ primeiroNome(f.pessoa.nomeCompleto) }}</a>
                    </div>
                  </li>
                }
              </ul>
            }
          </div>
        } @empty {
          <p class="vazio">Nenhum relacionamento ou filho cadastrado.</p>
        }
      </section>
    } @else if (erro()) {
      <p class="erro">{{ erro() }}</p>
    } @else {
      <p>Carregando…</p>
    }
  `,
  styles: `
    .aviso p { margin: 0 0 10px; }
    .aviso label { display: flex; flex-direction: column; gap: 6px; }
    h2 { margin-top: 0; }
    .linha-vinculo {
      display: grid; grid-template-columns: 70px minmax(200px, 300px) 1fr; gap: 12px; align-items: center;
      padding: 10px 0; border-bottom: 1px solid #efe6d4;
    }
    .papel { font-weight: 700; color: var(--marinho); }
    .vazio { color: var(--cinza); font-style: italic; font-size: .9rem; }
    .acoes { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .busca { min-width: 240px; flex: 1; }
    .uniao { padding: 12px 0; border-bottom: 1px solid #efe6d4; }
    .uniao:last-child { border-bottom: 0; }
    .cab { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
    .cab app-cartao-pessoa { min-width: 220px; }
    select { width: auto; }
    .filhos { list-style: none; margin: 10px 0 0 26px; padding: 0 0 0 16px; border-left: 2px solid var(--ouro-claro); display: flex; flex-direction: column; gap: 8px; }
    .filhos li { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .filhos app-cartao-pessoa { min-width: 220px; }
    .dica { color: var(--cinza); font-size: .85rem; }
    @media (max-width: 700px) {
      .linha-vinculo { grid-template-columns: 1fr; gap: 6px; }
      .filhos { margin-left: 6px; }
    }
  `,
})
export class CorrigirVinculosPage {
  private api = inject(ApiService);
  protected sessao = inject(SessaoService);
  private router = inject(Router);

  /** Da rota /pessoa/:id/corrigir. */
  readonly id = input.required<string>();

  protected readonly detalhe = signal<PessoaDetalhe | null>(null);
  protected readonly erro = signal<string | null>(null);
  protected readonly mensagem = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly trocando = signal<Operacao | null>(null);
  protected readonly escolhido = signal<PessoaResumo | null>(null);
  protected motivo = '';
  protected readonly tipos = TIPOS_UNIAO;
  protected readonly rotuloUniao = rotuloUniao;

  constructor() {
    effect(() => {
      const id = Number(this.id());
      untracked(() => {
        this.mensagem.set(null);
        this.trocando.set(null);
        this.carregar(id);
      });
    });
  }

  protected genitores(d: PessoaDetalhe): { operacao: Operacao; rotulo: string; atual: PessoaResumo | null }[] {
    return [
      { operacao: 'TROCAR_PAI', rotulo: 'Pai', atual: d.pai },
      { operacao: 'TROCAR_MAE', rotulo: 'Mãe', atual: d.mae },
    ];
  }

  protected comecarTroca(op: Operacao): void {
    this.escolhido.set(null);
    this.trocando.set(op);
  }

  protected trocarGenitor(op: Operacao): void {
    const d = this.detalhe();
    const novo = this.escolhido();
    if (!d || !novo) return;
    this.enviar({ operacao: op, pessoaId: d.pessoa.id, outroId: novo.id });
  }

  protected removerGenitor(op: Operacao, atual: PessoaResumo): void {
    const d = this.detalhe();
    if (!d) return;
    const papel = op === 'TROCAR_PAI' ? 'o pai' : 'a mãe';
    if (!confirm(`Tirar ${atual.nomeCompleto} como ${papel === 'o pai' ? 'pai' : 'mãe'} de ${d.pessoa.nomeCompleto}?\nAs duas pessoas continuam cadastradas.`)) return;
    this.enviar({ operacao: op, pessoaId: d.pessoa.id, outroId: null });
  }

  protected removerFilho(filho: PessoaResumo, d: PessoaDetalhe): void {
    if (!confirm(`${filho.nomeCompleto} não é filho(a) de ${d.pessoa.nomeCompleto}?\nA ligação entre os dois é desfeita; as duas pessoas continuam cadastradas.`)) return;
    this.enviar({ operacao: 'REMOVER_FILHO', pessoaId: filho.id, outroId: d.pessoa.id });
  }

  protected mudarTipo(u: UniaoNo, tipo: TipoUniao): void {
    if (!u.uniaoId || tipo === u.tipo) return;
    this.enviar({ operacao: 'MUDAR_TIPO_RELACIONAMENTO', uniaoId: u.uniaoId, tipoUniao: tipo });
  }

  protected removerRelacionamento(u: UniaoNo, d: PessoaDetalhe): void {
    if (!u.uniaoId) return;
    if (!confirm(`Remover o relacionamento entre ${d.pessoa.nomeCompleto} e ${u.parceiro?.nomeCompleto}?\nOs filhos continuam ligados ao pai e à mãe.`)) return;
    this.enviar({ operacao: 'REMOVER_RELACIONAMENTO', uniaoId: u.uniaoId });
  }

  protected tipoOferecido(tipo: TipoUniao): boolean {
    return this.tipos.some((t) => t.valor === tipo);
  }

  protected primeiroNome(nome: string): string {
    return nome.trim().split(/\s+/)[0];
  }

  protected abrir(p: PessoaResumo): void {
    this.router.navigate(['/pessoa', p.id]);
  }

  private enviar(correcao: Correcao): void {
    const d = this.detalhe();
    if (!d) return;
    this.enviando.set(true);
    this.erro.set(null);
    this.mensagem.set(null);
    this.api.solicitar('CORRECAO_VINCULO', correcao, this.sessao.admin() ? null : textoOuNulo(this.motivo)).subscribe({
      next: (s: Solicitacao) => {
        this.enviando.set(false);
        this.trocando.set(null);
        if (s.status === 'APROVADA') {
          this.mensagem.set(`Corrigido: ${s.resumo}.`);
        } else {
          this.mensagem.set(`Pedido enviado ao administrador: ${s.resumo}. Acompanhe em Minhas Solicitações.`);
          this.motivo = '';
        }
        this.carregar(d.pessoa.id);
      },
      error: (e) => {
        this.enviando.set(false);
        this.erro.set(mensagemDeErro(e));
        // O select de tipo volta ao valor real
        this.carregar(d.pessoa.id);
      },
    });
  }

  private carregar(id: number): void {
    this.api.detalhe(id).subscribe({
      next: (d) => this.detalhe.set(d),
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }
}
