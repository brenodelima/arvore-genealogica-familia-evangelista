import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { BuscaPessoaComponent } from '../componentes/busca-pessoa';
import { CartaoPessoaComponent } from '../componentes/cartao-pessoa';
import { IconeComponent } from '../componentes/icone';
import { ApiService } from '../core/api.service';
import { Parentesco, PessoaResumo, VinculoParentesco } from '../core/models';
import { mensagemDeErro } from '../core/util';

/**
 * Descobrir parentesco: escolhem-se duas pessoas e o sistema diz como elas são parentes
 * (irmão, tia-avó, primo de segundo grau por parte de mãe, cunhado...), com o caminho na árvore até o
 * ancestral em comum. Quando há casamentos dentro da família, mostra todos os caminhos.
 * O endereço guarda as duas pessoas (?a=1&b=2), para poder mandar o resultado para alguém.
 */
@Component({
  selector: 'app-parentesco',
  imports: [BuscaPessoaComponent, CartaoPessoaComponent, IconeComponent],
  template: `
    <div class="titulo-pagina">
      <div>
        <h1>Descobrir Parentesco</h1>
        <p>Escolha duas pessoas da família e veja como elas são parentes.</p>
      </div>
    </div>

    <section class="painel escolha">
      <div class="campo">
        <span class="rotulo">Primeira pessoa</span>
        <app-busca-pessoa [(selecionada)]="pessoaA" placeholder="Digite o nome…" [excluir]="pessoaB() ? [pessoaB()!.id] : []" />
      </div>
      <button type="button" class="trocar" (click)="trocar()" title="Trocar as duas de lugar" aria-label="Trocar as duas de lugar">⇄</button>
      <div class="campo">
        <span class="rotulo">Segunda pessoa</span>
        <app-busca-pessoa [(selecionada)]="pessoaB" placeholder="Digite o nome…" [excluir]="pessoaA() ? [pessoaA()!.id] : []" />
      </div>
      <button type="button" class="btn descobrir" [disabled]="!pessoaA() || !pessoaB() || carregando()" (click)="descobrir()">
        <app-icone nome="parentesco" [tamanho]="18" /> {{ carregando() ? 'Procurando…' : 'Descobrir' }}
      </button>
    </section>

    @if (erro()) {
      <p class="erro">{{ erro() }}</p>
    }

    @if (resultado(); as r) {
      @if (!r.vinculos.length) {
        <section class="painel vazio">
          <h2>Nenhum parentesco encontrado</h2>
          <p>Pelo que está cadastrado, <b>{{ r.a.nomeCompleto }}</b> e <b>{{ r.b.nomeCompleto }}</b> não têm um ancestral em comum
            nem estão ligados por casamento. Talvez falte cadastrar algum pai, mãe ou relacionamento.</p>
        </section>
      } @else {
        @if (caminhosDeSangue(r) > 1) {
          <p class="aviso">♥ São parentes por <b>{{ caminhosDeSangue(r) }} caminhos</b> diferentes — isso acontece quando há casamento dentro da própria família.</p>
        }
        @for (v of r.vinculos; track $index) {
          <section class="painel vinculo" [class.casamento]="v.natureza === 'CASAMENTO'">
            <span class="natureza">{{ v.natureza === 'SANGUE' ? 'Parentesco de sangue' : 'Parentesco por casamento' }}</span>
            <h2>{{ v.titulo }}</h2>
            @if (v.lados.length) {
              <div class="lados">
                @for (l of v.lados; track l) { <span class="lado">{{ l }}</span> }
              </div>
            }
            <p class="frase">{{ v.frase }}</p>

            @if (v.natureza === 'SANGUE') {
              <div class="caminho">
                <span class="rotulo-ancestral">{{ v.ancestrais.length > 1 ? 'Ancestrais em comum' : 'Ancestral em comum' }}</span>
                <div class="ancestrais">
                  @for (p of v.ancestrais; track p.id) {
                    <app-cartao-pessoa [pessoa]="p" [pequeno]="true" [destaque]="p.id === r.a.id || p.id === r.b.id" (selecionar)="abrir($event)" />
                  }
                </div>
                @if (descida(v.caminhoA).length || descida(v.caminhoB).length) {
                  <div class="ramos">
                    @for (ramo of [descida(v.caminhoA), descida(v.caminhoB)]; track $index) {
                      @if (ramo.length) {
                        <div class="ramo">
                          @for (p of ramo; track p.id) {
                            <span class="fio"></span>
                            <app-cartao-pessoa [pessoa]="p" [pequeno]="true" [destaque]="p.id === r.a.id || p.id === r.b.id" (selecionar)="abrir($event)" />
                          }
                        </div>
                      }
                    }
                  </div>
                }
              </div>
            } @else if (v.via) {
              <div class="ligacao">
                <app-cartao-pessoa [pessoa]="r.a" [pequeno]="true" [destaque]="true" (selecionar)="abrir($event)" />
                <span class="elo">♥</span>
                <app-cartao-pessoa [pessoa]="v.via" [pequeno]="true" (selecionar)="abrir($event)" />
                <span class="elo">♥</span>
                <app-cartao-pessoa [pessoa]="r.b" [pequeno]="true" [destaque]="true" (selecionar)="abrir($event)" />
              </div>
            }
          </section>
        }
      }
    }
  `,
  styles: `
    .escolha { display: grid; grid-template-columns: 1fr auto 1fr auto; gap: 12px 14px; align-items: end; }
    .campo { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .rotulo { font-size: .82rem; font-weight: 600; color: var(--cinza); }
    .trocar {
      width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--borda); background: #fff;
      font-size: 1.1rem; color: #9b6f24; cursor: pointer;
    }
    .trocar:hover { background: var(--ouro-suave); }
    .descobrir { display: inline-flex; align-items: center; gap: 8px; height: 40px; }
    .erro { color: var(--perigo, #b42318); margin: 14px 0 0; }
    .aviso {
      margin: 18px 0 0; padding: 10px 14px; border-radius: 12px; background: var(--ouro-suave); color: #6b4c16; font-size: .92rem;
    }

    .vinculo { margin-top: 18px; text-align: center; }
    .natureza { font-size: .74rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--cinza); }
    .vinculo h2 {
      margin: 4px 0 6px; font-family: var(--serifa); font-size: 1.7rem; color: var(--marinho);
    }
    .lados { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-bottom: 8px; }
    .lado {
      padding: 3px 12px; border-radius: 999px; background: var(--marinho); color: var(--ouro-claro); font-size: .78rem; font-weight: 600;
    }
    .frase { margin: 4px auto 0; max-width: 640px; color: var(--cinza); }

    .caminho { display: flex; flex-direction: column; align-items: center; margin-top: 18px; }
    .rotulo-ancestral { font-family: var(--serifa); font-style: italic; font-weight: 600; color: #9b6f24; font-size: .9rem; margin-bottom: 8px; }
    .ancestrais { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
    .ramos { display: flex; justify-content: center; gap: 28px; flex-wrap: wrap; }
    .ramo { display: flex; flex-direction: column; align-items: center; }
    .fio { width: 2px; height: 22px; background: linear-gradient(var(--ouro-claro), var(--ouro)); border-radius: 2px; }

    .ligacao { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 10px; margin-top: 16px; }
    .elo { color: #c9963b; font-size: 1rem; }
    .vazio h2 { margin-top: 0; }

    @media (max-width: 760px) {
      .escolha { grid-template-columns: 1fr; }
      .trocar { justify-self: center; transform: rotate(90deg); }
      .descobrir { justify-content: center; }
      .ramos { gap: 14px; }
    }
  `,
})
export class ParentescoPage {
  private api = inject(ApiService);
  private router = inject(Router);

  /** Do endereço (?a=1&b=2). */
  readonly a = input<string>();
  readonly b = input<string>();

  protected readonly pessoaA = signal<PessoaResumo | null>(null);
  protected readonly pessoaB = signal<PessoaResumo | null>(null);
  protected readonly resultado = signal<Parentesco | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);

  constructor() {
    effect(() => {
      const a = Number(this.a());
      const b = Number(this.b());
      untracked(() => this.abrirDoEndereco(a, b));
    });
  }

  /** Pessoas do endereço: com as duas, já mostra o resultado; com uma só, deixa ela escolhida. */
  private abrirDoEndereco(a: number, b: number): void {
    const atualA = this.pessoaA()?.id;
    const atualB = this.pessoaB()?.id;
    if (a && b && a !== b) {
      if (this.resultado()?.a.id === a && this.resultado()?.b.id === b) return;
      this.consultar(a, b);
    } else if (a && a !== atualA) {
      this.api.detalhe(a).subscribe({ next: (d) => this.pessoaA.set({ ...d.pessoa, fotoId: null } as PessoaResumo) });
    }
    if (!a && !b && (atualA || atualB)) {
      this.pessoaA.set(null);
      this.pessoaB.set(null);
      this.resultado.set(null);
    }
  }

  protected trocar(): void {
    const a = this.pessoaA();
    this.pessoaA.set(this.pessoaB());
    this.pessoaB.set(a);
    if (this.resultado() && this.pessoaA() && this.pessoaB()) this.descobrir();
  }

  protected descobrir(): void {
    const a = this.pessoaA();
    const b = this.pessoaB();
    if (!a || !b) return;
    this.router.navigate([], { queryParams: { a: a.id, b: b.id }, replaceUrl: true });
    this.consultar(a.id, b.id);
  }

  private consultar(a: number, b: number): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.api.parentesco(a, b).subscribe({
      next: (r) => {
        this.resultado.set(r);
        this.pessoaA.set(r.a);
        this.pessoaB.set(r.b);
        this.carregando.set(false);
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e));
        this.resultado.set(null);
        this.carregando.set(false);
      },
    });
  }

  /** Quantos caminhos de sangue ligam as duas (mais de um = casamento dentro da família). */
  protected caminhosDeSangue(r: Parentesco): number {
    return r.vinculos.filter((v) => v.natureza === 'SANGUE').length;
  }

  /** Do filho do ancestral até a pessoa (o caminho vem da pessoa até o ancestral). */
  protected descida(caminho: PessoaResumo[]): PessoaResumo[] {
    return caminho.slice(0, -1).reverse();
  }

  protected abrir(p: PessoaResumo): void {
    this.router.navigate(['/arvore', p.id]);
  }
}
