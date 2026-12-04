import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Observable, of, tap } from 'rxjs';
import { CartaoPessoaComponent } from '../componentes/cartao-pessoa';
import { ApiService } from '../core/api.service';
import { AncestralNo, Arvore, PessoaResumo, UniaoNo } from '../core/models';
import { SessaoService } from '../core/sessao.service';
import { mensagemDeErro, nomeCurto, periodo, rotuloMotivoFim, rotuloUniao } from '../core/util';

/** Quantas gerações acima buscar só para montar a linhagem (o caminho até o topo). */
const GERACOES_LINHAGEM = 8;

interface Lugar {
  pessoa: PessoaResumo;
  /** view-transition-name: o cartão "voa" de um lugar para o outro ao trocar de pessoa. */
  vt: string | null;
}
interface RelacionamentoVisao {
  uniao: UniaoNo;
  parceiro: Lugar | null;
  filhos: (Lugar & { temFamilia: boolean })[];
}

/**
 * A árvore aberta aos poucos, de cima para baixo. Mostra sempre só uma família:
 * os pais da pessoa em foco, a pessoa, seus relacionamentos (casamento, namoro...) e os filhos de cada um.
 * Clicar num filho desce uma geração (irmãos e avós somem); clicar num dos pais, ou na linhagem, sobe.
 * Começa pelo topo da família (o antepassado mais antigo).
 */
@Component({
  selector: 'app-arvore',
  imports: [RouterLink, CartaoPessoaComponent],
  template: `
    @if (erro()) {
      <p class="erro">{{ erro() }}</p>
    } @else if (vazia()) {
      <div class="painel vazia">
        <h1>A árvore ainda está vazia</h1>
        <p>Comece cadastrando o familiar mais antigo que você conhece. Depois é só ir adicionando pais, filhos e relacionamentos a partir dele.</p>
        @if (sessao.podeEditar()) { <a class="btn" routerLink="/nova-pessoa">Cadastrar o primeiro familiar</a> }
      </div>
    } @else if (visao(); as v) {
      <div class="cabecalho">
        <div class="titulo-pagina" style="margin:0"><div><h1>{{ v.foco.pessoa.apelido || v.foco.pessoa.nomeCompleto }}</h1><p>{{ v.foco.pessoa.apelido ? v.foco.pessoa.nomeCompleto : 'Nossa Árvore Genealógica' }}</p></div></div>
        <div class="acoes">
          <a class="btn pequeno" [routerLink]="['/pessoa', v.foco.pessoa.id]">Ver detalhes e fotos</a>
          @if (sessao.podeEditar()) {
            <a class="btn secundario pequeno" [routerLink]="['/pessoa', v.foco.pessoa.id, 'adicionar']">+ Adicionar familiar</a>
            <a class="btn secundario pequeno" [routerLink]="['/pessoa', v.foco.pessoa.id, 'vinculo']">Ligar a alguém já cadastrado</a>
          }
        </div>
      </div>

      <nav class="linhagem" aria-label="Linhagem">
        @let anterior = historico().at(-1);
        <button type="button" class="voltar" (click)="voltar()" [disabled]="!anterior"
          [title]="anterior ? 'Voltar para ' + anterior.nomeCompleto : 'Nada para voltar ainda'">
          ← Voltar
          @if (anterior) { <span class="para">para {{ anterior.apelido || nomeCurto(anterior.nomeCompleto) }}</span> }
        </button>
        <span class="divisor"></span>
        <span class="rot">Linhagem</span>
        @for (p of trilha(); track p.id; let ultimo = $last) {
          @if (ultimo) {
            <span class="elo atual">{{ p.apelido || nomeCurto(p.nomeCompleto) }}</span>
          } @else {
            <button type="button" class="elo" (click)="irPara(p)" [title]="'Voltar para ' + p.nomeCompleto">{{ p.apelido || nomeCurto(p.nomeCompleto) }}</button>
            <span class="sep">›</span>
          }
        }
        <span class="espaco"></span>
        @if (!v.ehRaiz) { <button type="button" class="atalho" (click)="irParaTopo()">▲ Topo da família</button> }
        @if (sessao.usuario()?.pessoaId; as minhaPessoa) {
          @if (minhaPessoa !== v.foco.pessoa.id) { <button type="button" class="atalho" (click)="irPara({ id: minhaPessoa })">Eu na árvore</button> }
        }
      </nav>

      <div class="moldura">
        <div class="palco" [class.carregando]="carregando()">

          <!-- Pais (subir uma geração) -->
          @if (v.pai || v.mae) {
            <section class="nivel pais">
              <span class="titulo-nivel">Pais</span>
              <div class="casal">
                @if (v.pai) { <app-cartao-pessoa [pessoa]="v.pai.pessoa" [pequeno]="true" [style.view-transition-name]="v.pai.vt" (selecionar)="irPara($event)" /> }
                @if (v.pai && v.mae) { <span class="coracao">♥</span> }
                @if (v.mae) { <app-cartao-pessoa [pessoa]="v.mae.pessoa" [pequeno]="true" [style.view-transition-name]="v.mae.vt" (selecionar)="irPara($event)" /> }
              </div>
            </section>
            <span class="fio"></span>
          } @else {
            <span class="selo-topo">✦ Início da família</span>
          }

          <!-- A pessoa em foco -->
          <section class="nivel foco">
            <app-cartao-pessoa [pessoa]="v.foco.pessoa" [destaque]="true" [style.view-transition-name]="v.foco.vt" (selecionar)="abrirDetalhes($event)" />
          </section>

          <!-- Relacionamentos e filhos -->
          @if (v.relacionamentos.length) {
            <span class="fio"></span>
            <div class="relacionamentos" [class.varios]="v.relacionamentos.length > 1">
              @for (r of v.relacionamentos; track $index) {
                <section class="relacionamento" [class.nao-cadastrado]="!r.uniao.uniaoId">
                  <div class="cab-rel">
                    <span class="tipo">
                      <span class="coracao">♥</span>
                      {{ r.parceiro ? rotuloUniao(r.uniao.tipo) : 'Filhos' }}
                      @if (periodo(r.uniao.dataInicio, r.uniao.dataFim); as per) { · {{ per }} }
                      @if (r.uniao.motivoFim) { ({{ rotuloMotivoFim(r.uniao.motivoFim) }}) }
                    </span>
                    @if (r.parceiro) {
                      <app-cartao-pessoa [pessoa]="r.parceiro.pessoa" [pequeno]="true" [style.view-transition-name]="r.parceiro.vt" (selecionar)="irPara($event)" />
                      @if (!r.uniao.uniaoId && sessao.admin()) {
                        <a class="definir" [routerLink]="['/pessoa', v.foco.pessoa.id, 'vinculo']" [queryParams]="{ tipo: 'PARCEIRO_DE', com: r.parceiro.pessoa.id }">Definir relacionamento</a>
                      }
                    } @else {
                      <span class="desconhecido">Outro pai/mãe não informado</span>
                    }
                  </div>
                  @if (r.filhos.length) {
                    <div class="filhos">
                      @if (r.parceiro) {
                        <h3 class="rotulo-filhos">{{ rotuloFilhos(r.filhos) }}</h3>
                      }
                      @for (f of r.filhos; track f.pessoa.id) {
                        <div class="filho">
                          <app-cartao-pessoa [pessoa]="f.pessoa" [pequeno]="true" [style.view-transition-name]="f.vt" (selecionar)="irPara($event)" />
                          @if (f.temFamilia) {
                            <button type="button" class="abrir" (click)="irPara(f.pessoa)" [title]="'Ver a família de ' + f.pessoa.nomeCompleto">▼ ver família</button>
                          }
                        </div>
                      }
                    </div>
                  } @else {
                    <p class="sem-filhos">Sem filhos cadastrados neste relacionamento.</p>
                  }
                </section>
              }
            </div>
          } @else {
            <p class="vazio sem-rel">Nenhum relacionamento ou filho cadastrado para {{ v.foco.pessoa.nomeCompleto }}.</p>
          }
        </div>
      </div>
      <p class="legenda">
        <span class="m">■</span> masculino <span class="f">■</span> feminino ·
        clique num filho para descer uma geração, num dos pais para subir · clique na pessoa em destaque para ver os detalhes
      </p>
    } @else {
      <p class="vazio">Carregando a árvore…</p>
    }
  `,
  styles: `
    .cabecalho { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 12px; }
    .cabecalho h1 { margin: 0; }
    .vazia { text-align: center; padding: 40px; }

    .linhagem {
      display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-bottom: 12px;
      padding: 8px 12px; border-radius: 12px; background: var(--ouro-suave); border: 1px solid #efdfbd; font-size: .84rem;
    }
    .linhagem .rot { font-weight: 700; color: #9b6f24; text-transform: uppercase; letter-spacing: .08em; font-size: .7rem; margin-right: 4px; }
    .elo { border: 0; background: none; padding: 2px 4px; border-radius: 6px; color: var(--marinho); font-weight: 600; cursor: pointer; font: inherit; font-weight: 600; }
    button.elo:hover { background: rgba(201,150,59,.18); }
    .elo.atual { color: #9b6f24; font-family: var(--serifa); font-weight: 700; }
    .sep { color: #c9a35a; }
    .espaco { flex: 1; }
    .atalho {
      border: 1px solid #e6d3a8; background: #fff; color: var(--marinho); border-radius: 999px; padding: 4px 12px;
      font: inherit; font-size: .8rem; font-weight: 600; cursor: pointer;
    }
    .atalho:hover { border-color: var(--ouro); }
    .voltar {
      display: inline-flex; align-items: center; gap: 5px; border: 0; border-radius: 999px; padding: 5px 13px;
      background: var(--marinho); color: #fff; font: inherit; font-size: .8rem; font-weight: 700; cursor: pointer;
      box-shadow: 0 3px 10px rgba(19,35,63,.18); transition: background .15s, opacity .15s;
    }
    .voltar:hover:not(:disabled) { background: var(--marinho-claro); }
    .voltar:disabled { opacity: .35; cursor: default; box-shadow: none; }
    .voltar .para { font-weight: 500; color: var(--ouro-claro); max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .divisor { width: 1px; height: 18px; background: #e6d3a8; margin: 0 4px; }

    .moldura {
      position: relative; overflow: hidden; isolation: isolate;
      border: 1px solid var(--borda); border-radius: 20px; box-shadow: var(--sombra);
      background: radial-gradient(ellipse at 50% 0%, #fffdf8 0%, #f8f3ea 70%);
    }
    .palco { display: flex; flex-direction: column; align-items: center; padding: 26px 16px 34px; transition: opacity .2s; }
    .palco.carregando { opacity: .55; pointer-events: none; }

    .nivel { display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .titulo-nivel { font-size: .7rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--cinza); }
    .casal { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center; }
    .coracao { color: var(--ouro); font-size: 1rem; }
    .fio { width: 2px; height: 26px; background: linear-gradient(var(--ouro-claro), var(--ouro)); border-radius: 2px; }
    .selo-topo {
      font-family: var(--serifa); font-style: italic; font-weight: 600; color: #9b6f24; font-size: .9rem; margin-bottom: 12px;
    }

    .relacionamentos { display: flex; flex-wrap: wrap; justify-content: center; gap: 18px; width: 100%; }
    .relacionamento {
      flex: 1 1 320px; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 14px;
      padding: 14px 14px 16px; border-radius: 16px; background: rgba(255,255,255,.7); border: 1px solid #eee3cf;
    }
    .relacionamentos:not(.varios) .relacionamento { background: transparent; border-color: transparent; padding-top: 0; }
    .relacionamento.nao-cadastrado { border-style: dashed; }
    .cab-rel { display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .tipo {
      display: inline-flex; align-items: center; gap: 6px; padding: 3px 12px; border-radius: 999px;
      background: var(--marinho); color: var(--ouro-claro); font-size: .76rem; font-weight: 600;
    }
    .tipo .coracao { color: var(--ouro-claro); font-size: .85rem; }
    .nao-cadastrado .tipo { background: #fff; color: var(--cinza); border: 1px dashed #c9ccd3; }
    .nao-cadastrado .tipo .coracao { color: #c9ccd3; }
    .definir { font-size: .78rem; font-weight: 600; color: #9b6f24; }
    .desconhecido { font-size: .8rem; color: var(--cinza); font-style: italic; }

    .filhos {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 12px 14px; position: relative;
      padding-top: 16px; border-top: 2px solid var(--ouro-claro); width: 100%;
    }
    .filho { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .abrir {
      border: 0; background: none; color: #9b6f24; font: inherit; font-size: .74rem; font-weight: 700; cursor: pointer;
      padding: 2px 8px; border-radius: 999px;
    }
    .abrir:hover { background: var(--ouro-suave); }
    .rotulo-filhos {
      flex-basis: 100%; margin: -4px 0 2px; text-align: center;
      font-family: var(--serifa); font-style: italic; font-weight: 600; font-size: .86rem; color: #9b6f24;
    }
    .sem-filhos { margin: 0; font-size: .8rem; color: var(--cinza); }
    .sem-rel { margin-top: 18px; }

    .legenda { color: var(--cinza); font-size: .82rem; margin-top: 8px; }
    .legenda .m { color: var(--azul); } .legenda .f { color: var(--rosa); }

    @media (max-width: 600px) {
      .palco { padding: 18px 8px 26px; }
      .relacionamento { flex-basis: 100%; padding: 12px 6px 14px; }
      .filhos { gap: 10px; }
    }
  `,
})
export class ArvorePage {
  private api = inject(ApiService);
  private router = inject(Router);
  protected sessao = inject(SessaoService);

  /** Id vindo da rota /arvore/:id (vazio: abre o topo da família). */
  readonly id = input<string>();

  protected readonly arvore = signal<Arvore | null>(null);
  /** Caminho do topo da família até a pessoa em foco. */
  protected readonly trilha = signal<PessoaResumo[]>([]);
  /** Por onde a pessoa passou nesta página, para o botão Voltar desfazer um clique sem querer. */
  protected readonly historico = signal<PessoaResumo[]>([]);
  protected readonly carregando = signal(false);
  protected readonly vazia = signal(false);
  protected readonly erro = signal<string | null>(null);

  /** Árvores já buscadas: ao clicar, busca antes de navegar, para a troca ser animada de uma vez. */
  private readonly cache = new Map<number, Arvore>();

  protected readonly rotuloUniao = rotuloUniao;

  /** "Filhos deste relacionamento", ou "Filho"/"Filha" quando é um só. */
  protected rotuloFilhos(filhos: Lugar[]): string {
    const quem = filhos.length > 1 ? 'Filhos' : filhos[0]?.pessoa.sexo === 'FEMININO' ? 'Filha' : 'Filho';
    return quem + ' deste relacionamento';
  }
  protected readonly rotuloMotivoFim = rotuloMotivoFim;
  protected readonly periodo = periodo;
  protected readonly nomeCurto = nomeCurto;

  /** O que aparece na tela, com um nome de transição único por pessoa. */
  protected readonly visao = computed(() => {
    const a = this.arvore();
    if (!a) return null;
    const usados = new Set<number>();
    const lugar = (p: PessoaResumo): Lugar => {
      const vt = usados.has(p.id) ? null : `pessoa-${p.id}`;
      usados.add(p.id);
      return { pessoa: p, vt };
    };
    const foco = lugar(a.pessoa);
    const pai = a.pai ? lugar(a.pai.pessoa) : null;
    const mae = a.mae ? lugar(a.mae.pessoa) : null;
    const relacionamentos: RelacionamentoVisao[] = a.unioes.map((u) => ({
      uniao: u,
      parceiro: u.parceiro ? lugar(u.parceiro) : null,
      filhos: u.filhos.map((f) => ({ ...lugar(f.pessoa), temFamilia: f.temMaisAbaixo || f.unioes.length > 0 })),
    }));
    return { foco, pai, mae, relacionamentos, ehRaiz: !a.pai && !a.mae };
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => (id ? this.mostrar(+id) : this.irParaTopo(true)));
    });
  }

  protected irPara(pessoa: Pick<PessoaResumo, 'id'> | null, voltando = false): void {
    if (!pessoa || pessoa.id === this.arvore()?.pessoa.id) return;
    this.carregando.set(true);
    this.buscar(pessoa.id).subscribe({
      next: () => {
        const atual = this.arvore()?.pessoa;
        if (!voltando && atual) this.historico.update((h) => [...h, atual].slice(-50));
        this.router.navigate(['/arvore', pessoa.id]);
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }

  protected voltar(): void {
    const h = this.historico();
    const anterior = h.at(-1);
    if (!anterior) return;
    this.historico.set(h.slice(0, -1));
    this.irPara(anterior, true);
  }

  protected irParaTopo(substituir = false): void {
    this.api.raizDaFamilia().subscribe({
      next: (p) => {
        if (!p) this.vazia.set(true);
        else if (substituir) this.router.navigate(['/arvore', p.id], { replaceUrl: true });
        else this.irPara(p);
      },
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }

  protected abrirDetalhes(p: PessoaResumo): void {
    this.router.navigate(['/pessoa', p.id]);
  }

  private buscar(id: number): Observable<Arvore> {
    const pronta = this.cache.get(id);
    if (pronta) return of(pronta);
    return this.api.arvore(id, GERACOES_LINHAGEM, 1).pipe(tap((a) => this.cache.set(id, a)));
  }

  /** Mostra a pessoa da rota; se já foi buscada (clique), troca na hora, dentro da transição de tela. */
  private mostrar(id: number): void {
    this.erro.set(null);
    const pronta = this.cache.get(id);
    if (pronta) {
      this.aplicar(pronta);
      return;
    }
    this.carregando.set(true);
    this.buscar(id).subscribe({
      next: (a) => this.aplicar(a),
      error: (e) => {
        this.erro.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }

  private aplicar(a: Arvore): void {
    this.trilha.set(this.novaTrilha(a));
    this.arvore.set(a);
    this.carregando.set(false);
    // O cache vive só enquanto a página está aberta; limita o tamanho por garantia
    if (this.cache.size > 40) this.cache.clear();
  }

  /**
   * Linhagem: se veio descendo (clicou num filho), continua o caminho; se subiu, corta;
   * senão monta pelo lado com mais gerações acima (o pai, em caso de empate).
   */
  private novaTrilha(a: Arvore): PessoaResumo[] {
    const atual = this.trilha();
    const i = atual.findIndex((p) => p.id === a.pessoa.id);
    if (i >= 0) return atual.slice(0, i + 1);
    const ultimo = atual[atual.length - 1];
    if (ultimo && (a.pai?.pessoa.id === ultimo.id || a.mae?.pessoa.id === ultimo.id)) return [...atual, a.pessoa];

    const profundidade = (n: AncestralNo | null): number => (n ? 1 + Math.max(profundidade(n.pai), profundidade(n.mae)) : 0);
    const caminho: PessoaResumo[] = [a.pessoa];
    let no: { pai: AncestralNo | null; mae: AncestralNo | null } = a;
    for (;;) {
      const proximo = profundidade(no.pai) >= profundidade(no.mae) ? no.pai : no.mae;
      if (!proximo) break;
      caminho.unshift(proximo.pessoa);
      no = proximo;
    }
    return caminho;
  }
}
