import { DicaDirective, nomeParaDica } from '../componentes/dica';
import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, OnDestroy, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AberturaComponent } from '../componentes/abertura';
import { FotoComponent } from '../componentes/foto';
import { IconeComponent } from '../componentes/icone';
import { ApiService } from '../core/api.service';
import { SessaoService } from '../core/sessao.service';
import { Arvore, DescendenteNo, Painel, PessoaResumo } from '../core/models';
import { dataBR, iniciais, mensagemDeErro, nomeAbreviado, nomeCurto } from '../core/util';

interface FilhoPrevia {
  pessoa: PessoaResumo;
  netos: PessoaResumo[];
  maisNetos: number;
}

const MAX_FILHOS = 5;
const MAX_NETOS = 3;
const CHAVE_ABERTURA = 'arvore.abertura-vista';

function deveMostrarAbertura(): boolean {
  try {
    return !sessionStorage.getItem(CHAVE_ABERTURA) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Página inicial: capa, prévia da árvore, novidades, números e memórias. */
@Component({
  selector: 'app-inicio',
  imports: [NgTemplateOutlet, RouterLink, AberturaComponent, FotoComponent, IconeComponent, DicaDirective],
  template: `
    @if (abertura()) {
      <app-abertura [destino]="capa" [reverso]="aberturaReversa()" (revelar)="aoRevelar($event)" (concluida)="aoConcluir()" />
    }

    <section class="capa" #capa [class.esperando]="abertura()" role="button" tabindex="0"
      title="Rever a abertura" aria-label="Rever a abertura com a foto de Campo Preto"
      (click)="reverAbertura()" (keydown.enter)="reverAbertura()">
      <span class="rever"><app-icone nome="expandir" [tamanho]="14" /> Rever a abertura</span>
      <img class="fundo" src="campo-preto.jpg" alt="Pôr do sol em Campo Preto, Arneiroz" />
      <span class="origem"><app-icone nome="inicio" [tamanho]="14" /> Campo Preto · Arneiroz (CE) — onde tudo começou</span>
      <div class="capa-texto">
        <h1>Família <span>Evangelista</span></h1>
        <p>Uma família unida por laços de amor, história e propósito.</p>
      </div>
      <div class="capa-numero">
        <span class="icone-circulo"><app-icone nome="familia" [tamanho]="24" /></span>
        <span><b>{{ painel()?.totalPessoas ?? '–' }}</b> Membros<br />cadastrados</span>
      </div>
    </section>

    @if (erro()) { <p class="erro">{{ erro() }}</p> }

    <div class="grade">
      <!-- prévia da árvore -->
      <section class="cartao arvore-previa revelar" style="--atraso: 120ms">
        <header>
          <h2>Nossa Árvore Genealógica</h2>
          <div class="ferramentas">
            @if (previa()) {
              <div class="zoom" role="group" aria-label="Tamanho da árvore">
                <button type="button" (click)="mudarZoom(-0.1)" [disabled]="zoomAtual() <= ZOOM_MIN" title="Diminuir" aria-label="Diminuir">
                  <app-icone nome="menos" [tamanho]="16" />
                </button>
                <button type="button" class="porcentagem" (click)="zoomManual.set(null)"
                  [title]="zoomManual() === null ? 'Ajustado à tela' : 'Ajustar à tela'">{{ porcentagem() }}%</button>
                <button type="button" (click)="mudarZoom(0.1)" [disabled]="zoomAtual() >= ZOOM_MAX" title="Aumentar" aria-label="Aumentar">
                  <app-icone nome="mais" [tamanho]="16" />
                </button>
              </div>
            }
            <a class="btn secundario pequeno" routerLink="/arvore">Ver Árvore Completa <app-icone nome="seta" [tamanho]="16" /></a>
          </div>
        </header>
        @if (previa(); as a) {
          <div class="previa" #caixaPrevia>
           <div class="previa-conteudo" #conteudoPrevia [style.zoom]="zoomAtual()">
            <div class="casal">
              <ng-container [ngTemplateOutlet]="mini" [ngTemplateOutletContext]="{ $implicit: a.pessoa, grande: true }" />
              @if (conjuge(); as c) {
                <span class="coracao"><app-icone nome="coracao" [tamanho]="16" [preenchido]="true" /></span>
                <ng-container [ngTemplateOutlet]="mini" [ngTemplateOutletContext]="{ $implicit: c, grande: true }" />
              }
            </div>
            @if (filhos().length) {
              <div class="arvore arvore-desc">
                <ul>
                  @for (f of filhos(); track f.pessoa.id) {
                    <li>
                      <ng-container [ngTemplateOutlet]="mini" [ngTemplateOutletContext]="{ $implicit: f.pessoa }" />
                      @if (f.netos.length) {
                        <ul>
                          @for (n of f.netos; track n.id) {
                            <li><ng-container [ngTemplateOutlet]="mini" [ngTemplateOutletContext]="{ $implicit: n, pequeno: true }" /></li>
                          }
                        </ul>
                      }
                      @if (f.maisNetos) { <span class="mais-netos">+{{ f.maisNetos }}</span> }
                    </li>
                  }
                </ul>
              </div>
              @if (maisFilhos()) {
                <p class="mais-filhos">e mais {{ maisFilhos() }} filho(s) — veja na árvore completa</p>
              }
            }
           </div>
          </div>
        } @else if (painel() && !painel()!.raiz) {
          <div class="vazio-bloco">
            <p>A árvore ainda está vazia. Comece pelo familiar mais antigo que você conhece.</p>
            @if (sessao.podeEditar()) { <a class="btn" routerLink="/nova-pessoa">Cadastrar o primeiro familiar</a> }
          </div>
        } @else {
          <p class="vazio">Carregando…</p>
        }
      </section>

      <div class="coluna">
        <!-- novos membros -->
        <section class="cartao revelar" style="--atraso: 260ms">
          <header>
            <h2>Novos Membros</h2>
            <a routerLink="/familia" class="ver">Ver todos</a>
          </header>
          <ul class="novos">
            @for (m of painel()?.novosMembros ?? []; track m.pessoa.id) {
              <li>
                <a [routerLink]="['/pessoa', m.pessoa.id]">
                  <app-foto class="avatar" [fotoId]="m.pessoa.fotoId" [iniciais]="iniciais(m.pessoa)" />
                  <span class="texto">
                    <b>{{ m.pessoa.nomeCompleto }}</b>
                    @if (m.parentesco) { <small>{{ m.parentesco }}</small> }
                    <small class="data">Cadastrado em {{ dataBR(m.cadastradoEm) }}</small>
                  </span>
                  @if (m.fotos) { <span class="chip ouro">{{ m.fotos }} foto{{ m.fotos > 1 ? 's' : '' }}</span> }
                </a>
              </li>
            } @empty {
              <li class="vazio">{{ painel() ? 'Ninguém cadastrado ainda.' : 'Carregando…' }}</li>
            }
          </ul>
        </section>

        <!-- linha do tempo -->
        <section class="cartao revelar" style="--atraso: 400ms">
          <header>
            <h2>Linha do Tempo</h2>
            <a routerLink="/linha-do-tempo" class="ver">Ver tudo</a>
          </header>
          <ol class="tempo">
            @for (e of painel()?.linhaDoTempo ?? []; track $index) {
              <li>
                <span class="ponto"></span>
                <time>{{ dataBR(e.data) }}</time>
                @if (e.pessoaId) {
                  <a [routerLink]="['/pessoa', e.pessoaId]">{{ e.titulo }}</a>
                } @else {
                  <span>{{ e.titulo }}</span>
                }
              </li>
            } @empty {
              <li class="vazio">{{ painel() ? 'Cadastre datas de nascimento e de relacionamentos para montar a linha do tempo.' : 'Carregando…' }}</li>
            }
          </ol>
        </section>
      </div>
    </div>

    <div class="rodape">
      <section class="numeros revelar" style="--atraso: 520ms">
        <div>
          <app-icone nome="familia" [tamanho]="26" />
          <b>{{ painel()?.totalPessoas ?? '–' }}</b><span>Membros</span>
        </div>
        <div>
          <app-icone nome="arvore" [tamanho]="26" />
          <b>{{ painel()?.geracoes ?? '–' }}</b><span>Gerações</span>
        </div>
        <div>
          <app-icone nome="camera" [tamanho]="26" />
          <b>{{ painel()?.totalFotos ?? '–' }}</b><span>Fotos</span>
        </div>
      </section>

      <a class="convite revelar" style="--atraso: 640ms" routerLink="/nova-pessoa">
        <span class="icone-circulo"><app-icone nome="adicionar" [tamanho]="26" /></span>
        <span class="texto"><b>Adicionar Familiar</b><small>Faça parte da nossa história!</small></span>
        <span class="seta"><app-icone nome="seta" [tamanho]="18" /></span>
      </a>

      <section class="cartao memorias revelar" style="--atraso: 760ms">
        <header>
          <h2>Memórias da Família</h2>
          <a routerLink="/memorias" class="ver">Ver galeria</a>
        </header>
        @if (painel()?.memorias?.length) {
          <div class="carrossel">
            <button class="rolar" (click)="rolar(-1)" aria-label="Fotos anteriores"><app-icone nome="esquerda" [tamanho]="18" /></button>
            <div class="faixa" #faixa>
              @for (f of painel()!.memorias; track f.id) {
                <a [routerLink]="['/pessoa', f.pessoaId]" [title]="f.legenda || f.pessoaNome">
                  <app-foto class="foto" [fotoId]="f.id" [iniciais]="''" [alt]="f.legenda || f.pessoaNome" />
                </a>
              }
            </div>
            <button class="rolar" (click)="rolar(1)" aria-label="Próximas fotos"><app-icone nome="direita" [tamanho]="18" /></button>
          </div>
        } @else {
          <p class="vazio">As fotos aprovadas dos familiares aparecem aqui.</p>
        }
      </section>
    </div>

    <ng-template #mini let-p let-grande="grande" let-pequeno="pequeno">
      <a class="mini" [class.grande]="grande" [class.pequeno]="pequeno" [routerLink]="['/arvore', p.id]" [appDica]="nomeParaDica(p)">
        <app-foto class="foto" [fotoId]="p.fotoId" [iniciais]="iniciais(p)" [alt]="p.nomeCompleto" />
        <span class="nome">{{ nomeAbreviado(p) }}</span>
        @if (p.falecido) { <span class="anos" title="Falecido(a)">✝</span> }
      </a>
    </ng-template>
  `,
  styles: `
    /* ---------- capa */
    .capa {
      position: relative; overflow: hidden; border-radius: 22px; min-height: 280px; margin-bottom: 26px;
      display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 36px 44px;
      box-shadow: var(--sombra-forte);
    }
    .capa { cursor: pointer; }
    .capa:focus-visible { outline: 3px solid var(--ouro-claro); outline-offset: 3px; }
    .capa .fundo { transition: transform 1.2s cubic-bezier(.2,.7,.2,1); }
    .capa:hover .fundo { transform: scale(1.035); }
    .rever {
      position: absolute; z-index: 2; top: 14px; right: 16px; display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 12px; border-radius: 999px; font-size: .76rem; color: #fff; background: rgba(12,24,45,.45);
      border: 1px solid rgba(243,212,138,.45); backdrop-filter: blur(6px);
      opacity: 0; transform: translateY(-4px); transition: opacity .3s, transform .3s;
    }
    .capa:hover .rever, .capa:focus-visible .rever { opacity: 1; transform: none; }
    .capa.esperando .rever { display: none; }
    .capa .fundo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 12%; }
    .origem { position: absolute; z-index: 1; left: 44px; bottom: 16px; display: inline-flex; align-items: center; gap: 6px; font-size: .78rem; color: #f3e3bd; font-style: italic; letter-spacing: .2px; text-shadow: 0 1px 6px rgba(0,0,0,.5); }
    .capa::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(12,24,45,.78) 0%, rgba(12,24,45,.35) 50%, rgba(12,24,45,.05) 100%), linear-gradient(0deg, rgba(12,24,45,.45) 0%, rgba(12,24,45,0) 40%); }
    .capa-texto, .capa-numero { position: relative; z-index: 1; }
    /* enquanto a abertura roda, o card espera a foto chegar; depois o texto aparece */
    .capa-texto, .capa-numero, .origem { transition: opacity .9s ease .15s, transform .9s cubic-bezier(.2,.7,.2,1) .15s; }
    .capa-numero { transition-delay: .35s; }
    .capa.esperando { box-shadow: none; }
    .capa.esperando .fundo, .capa.esperando::after { visibility: hidden; }
    .capa.esperando .capa-texto, .capa.esperando .capa-numero, .capa.esperando .origem { opacity: 0; transform: translateY(14px); transition: none; }
    .capa h1 { font-size: 3.1rem; line-height: 1.05; color: #fff; margin: 0; text-shadow: 0 2px 16px rgba(0,0,0,.25); }
    .capa h1 span { display: block; background: var(--ouro-gradiente); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .capa p { color: #eef0f6; font-size: 1.05rem; max-width: 380px; margin: 14px 0 0; }
    .capa-numero {
      align-self: flex-end; display: flex; align-items: center; gap: 14px; padding: 14px 20px; border-radius: 16px;
      background: rgba(255,255,255,.94); color: var(--marinho); box-shadow: var(--sombra-forte); line-height: 1.25;
    }
    .capa-numero b { font-family: var(--serifa); font-size: 1.6rem; margin-right: 4px; }
    .icone-circulo { display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 50%; background: var(--ouro-suave); color: #a87a2c; flex-shrink: 0; }

    /* ---------- cartões */
    .grade { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 22px; align-items: start; }
    .coluna { display: flex; flex-direction: column; gap: 22px; }
    .cartao { background: #fff; border: 1px solid var(--borda); border-radius: 20px; padding: 22px 24px; box-shadow: var(--sombra); min-width: 0; }
    .cartao header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
    .cartao h2 { margin: 0; font-size: 1.2rem; }
    .ver { font-size: .85rem; font-weight: 600; color: #a87a2c; text-decoration: none; }
    .ver:hover { text-decoration: underline; }
    .vazio-bloco { text-align: center; padding: 30px 10px; }

    /* ---------- prévia da árvore */
    .ferramentas { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
    .zoom { display: inline-flex; align-items: center; border: 1px solid var(--borda); border-radius: 999px; background: #fff; overflow: hidden; }
    .zoom button { display: inline-flex; align-items: center; justify-content: center; height: 32px; min-width: 34px; padding: 0 8px; border: 0; background: none; color: var(--marinho); }
    .zoom button:hover:not(:disabled) { background: #fcf8ef; }
    .zoom button:disabled { opacity: .35; cursor: default; }
    .zoom .porcentagem { min-width: 54px; font-size: .8rem; font-weight: 600; border-left: 1px solid var(--borda); border-right: 1px solid var(--borda); }
    /* largo demais: rola para o lado, a partir da esquerda (centralizar cortaria o começo) */
    .previa { overflow-x: auto; padding: 6px 0 4px; }
    .previa-conteudo { display: flex; flex-direction: column; align-items: center; width: max-content; margin: 0 auto; }
    .casal { position: relative; display: flex; align-items: flex-start; gap: 10px; padding: 12px 18px; border-radius: 18px; background: linear-gradient(180deg, #fffaf0, #fff); border: 1px solid #f0e2c2; }
    .casal .coracao { align-self: center; margin-top: -24px; color: var(--ouro); }
    .previa .arvore-desc { min-width: max-content; }
    .previa .arvore li { padding-left: 8px; padding-right: 8px; }
    .mais-netos { margin-top: 6px; font-size: .75rem; color: var(--cinza); }
    .mais-filhos { margin: 14px 0 0; font-size: .82rem; color: var(--cinza); }
    .mini { display: flex; flex-direction: column; align-items: center; width: 104px; text-align: center; text-decoration: none; color: var(--texto); }
    .mini .foto {
      width: 62px; height: 62px; border-radius: 50%; font-size: .95rem; border: 3px solid #fff;
      box-shadow: 0 0 0 2px var(--ouro-claro), 0 4px 12px rgba(19,35,63,.12); transition: transform .15s;
    }
    .mini:hover .foto { transform: scale(1.06); }
    .mini.grande { width: 120px; }
    .mini.grande .foto { width: 78px; height: 78px; font-size: 1.1rem; }
    .mini.pequeno { width: 88px; }
    .mini.pequeno .foto { width: 48px; height: 48px; font-size: .8rem; }
    .mini .nome { margin-top: 7px; font-size: .8rem; font-weight: 600; line-height: 1.2; }
    .mini.grande .nome { font-size: .88rem; }
    .mini .anos { font-size: .72rem; color: var(--cinza); }

    /* ---------- novos membros */
    .novos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
    .novos a { display: flex; align-items: center; gap: 12px; padding: 8px; margin: 0 -8px; border-radius: 12px; text-decoration: none; color: var(--texto); }
    .novos a:hover { background: #fcf8ef; }
    .avatar { width: 44px; height: 44px; border-radius: 50%; flex-shrink: 0; font-size: .8rem; border: 2px solid var(--ouro-suave); }
    .novos .texto { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .novos b { font-size: .9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .novos small { font-size: .78rem; color: #4b5563; }
    .novos .data { color: var(--cinza); font-size: .74rem; }

    /* ---------- linha do tempo */
    .tempo { list-style: none; margin: 0; padding: 0 0 0 4px; position: relative; }
    .tempo li { position: relative; display: flex; flex-direction: column; padding: 0 0 16px 24px; }
    .tempo li:not(.vazio)::before { content: ''; position: absolute; left: 5px; top: 8px; bottom: -8px; width: 2px; background: #f0e2c2; }
    .tempo li:last-child::before { display: none; }
    .tempo li:last-child { padding-bottom: 0; }
    .tempo .ponto { position: absolute; left: 0; top: 3px; width: 12px; height: 12px; border-radius: 50%; background: var(--ouro-gradiente); box-shadow: 0 0 0 3px #fdf3dc; }
    .tempo time { font-size: .76rem; font-weight: 700; color: #a87a2c; }
    .tempo a, .tempo span:not(.ponto) { font-size: .88rem; color: var(--texto); text-decoration: none; }
    .tempo a:hover { text-decoration: underline; }
    .tempo .vazio { padding-left: 0; font-size: .88rem; }

    /* ---------- faixa inferior */
    .rodape { display: grid; grid-template-columns: 1.15fr 1fr 1.6fr; gap: 22px; margin-top: 22px; align-items: stretch; }
    .numeros {
      display: grid; grid-template-columns: repeat(3, 1fr); align-items: center; border-radius: 20px; padding: 22px 12px;
      background: radial-gradient(130% 120% at 0% 0%, #22375c 0%, var(--marinho) 55%, var(--marinho-escuro) 100%);
      color: #fff; box-shadow: var(--sombra-forte);
    }
    .numeros div { display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; }
    .numeros div + div { border-left: 1px solid rgba(243,212,138,.22); }
    .numeros app-icone { color: var(--ouro-claro); margin-bottom: 4px; }
    .numeros b { font-family: var(--serifa); font-size: 1.9rem; line-height: 1; }
    .numeros span { font-size: .8rem; color: #c9d0e0; }
    .convite {
      display: flex; align-items: center; gap: 16px; padding: 22px; border-radius: 20px; text-decoration: none;
      background: var(--ouro-gradiente); color: var(--marinho); box-shadow: 0 10px 28px rgba(201,150,59,.35); transition: transform .15s, box-shadow .15s;
    }
    .convite:hover { transform: translateY(-2px); box-shadow: 0 14px 34px rgba(201,150,59,.45); }
    .convite .icone-circulo { background: rgba(255,255,255,.55); color: var(--marinho); width: 56px; height: 56px; }
    .convite .texto { display: flex; flex-direction: column; flex: 1; }
    .convite b { font-family: var(--serifa); font-size: 1.25rem; }
    .convite small { font-size: .86rem; opacity: .85; }
    .convite .seta { display: inline-flex; padding: 9px; border-radius: 50%; background: var(--marinho); color: var(--ouro-claro); }
    .memorias { padding-bottom: 18px; }
    .memorias header { margin-bottom: 12px; }
    .carrossel { display: flex; align-items: center; gap: 8px; }
    .faixa { display: flex; gap: 10px; overflow-x: auto; scroll-behavior: smooth; scroll-snap-type: x mandatory; scrollbar-width: none; flex: 1; }
    .faixa::-webkit-scrollbar { display: none; }
    .faixa a { scroll-snap-align: start; flex-shrink: 0; }
    .faixa .foto { width: 108px; height: 84px; border-radius: 12px; transition: transform .15s; }
    .faixa a:hover .foto { transform: scale(1.04); }
    .rolar { display: inline-flex; padding: 6px; border-radius: 50%; border: 1px solid var(--borda); background: #fff; color: var(--marinho); }
    .rolar:hover { background: var(--ouro-suave); }

    @media (max-width: 1200px) {
      .grade { grid-template-columns: 1fr; }
      .coluna { display: grid; grid-template-columns: 1fr 1fr; }
      .rodape { grid-template-columns: 1fr 1fr; }
      .memorias { grid-column: 1 / -1; }
    }
    @media (max-width: 700px) {
      .capa { flex-direction: column; align-items: flex-start; padding: 26px 22px 44px; min-height: 0; border-radius: 18px; }
      .origem { left: 22px; bottom: 14px; }
      .capa h1 { font-size: 2.3rem; }
      .capa-numero { align-self: stretch; }
      .coluna, .rodape { grid-template-columns: 1fr; }
      .cartao { padding: 18px; }
      .cartao header { flex-wrap: wrap; }
    }
  `,
})
export class InicioPage implements OnDestroy {
  private api = inject(ApiService);
  protected sessao = inject(SessaoService);
  private faixa = viewChild<ElementRef<HTMLElement>>('faixa');

  protected readonly painel = signal<Painel | null>(null);
  protected readonly previa = signal<Arvore | null>(null);
  protected readonly erro = signal<string | null>(null);
  /** Abertura com a foto de Campo Preto: uma vez por visita, e nunca para quem pediu menos animação. */
  protected readonly abertura = signal(deveMostrarAbertura());
  /** A abertura foi pedida de novo pelo clique na foto: ela sai do card e volta à tela cheia. */
  protected readonly aberturaReversa = signal(false);
  private fimAbertura: ReturnType<typeof setTimeout> | undefined;

  protected readonly iniciais = iniciais;
  protected readonly dataBR = dataBR;
  protected readonly nomeCurto = nomeCurto;
  protected readonly nomeAbreviado = nomeAbreviado;
  protected readonly nomeParaDica = nomeParaDica;

  // ---- zoom da prévia da árvore: começa ajustado à largura da tela; os botões mudam à mão
  protected readonly ZOOM_MIN = 0.5;
  protected readonly ZOOM_MAX = 1.5;
  private readonly caixaPrevia = viewChild<ElementRef<HTMLElement>>('caixaPrevia');
  private readonly conteudoPrevia = viewChild<ElementRef<HTMLElement>>('conteudoPrevia');
  /** null = ajustado automaticamente à tela. */
  protected readonly zoomManual = signal<number | null>(null);
  private readonly zoomAjustado = signal(1);
  protected readonly zoomAtual = computed(() => this.zoomManual() ?? this.zoomAjustado());
  protected readonly porcentagem = computed(() => Math.round(this.zoomAtual() * 100));
  private observadorTamanho?: ResizeObserver;

  /** Primeiro parceiro(a) cadastrado da raiz, mostrado ao lado dela. */
  protected readonly conjuge = computed(() => this.previa()?.unioes.find((u) => u.parceiro)?.parceiro ?? null);

  private readonly todosFilhos = computed<DescendenteNo[]>(() => (this.previa()?.unioes ?? []).flatMap((u) => u.filhos));
  protected readonly filhos = computed<FilhoPrevia[]>(() =>
    this.todosFilhos()
      .slice(0, MAX_FILHOS)
      .map((f) => {
        const netos = f.unioes.flatMap((u) => u.filhos.map((n) => n.pessoa));
        return { pessoa: f.pessoa, netos: netos.slice(0, MAX_NETOS), maisNetos: Math.max(0, netos.length - MAX_NETOS) };
      }),
  );
  protected readonly maisFilhos = computed(() => Math.max(0, this.todosFilhos().length - MAX_FILHOS));

  constructor() {
    // quando a prévia aparece, acompanha a largura do card para manter a árvore inteira à vista
    effect(() => {
      const caixa = this.caixaPrevia()?.nativeElement;
      const conteudo = this.conteudoPrevia()?.nativeElement;
      untracked(() => {
        this.observadorTamanho?.disconnect();
        if (!caixa || !conteudo) return;
        this.observadorTamanho = new ResizeObserver(() => this.ajustarZoom());
        this.observadorTamanho.observe(caixa);
        this.observadorTamanho.observe(conteudo);
      });
    });
    if (this.abertura()) document.documentElement.classList.add('em-abertura');
    this.api.painel().subscribe({
      next: (p) => {
        this.painel.set(p);
        if (p.raiz) this.api.arvore(p.raiz.id, 0, 2).subscribe({ next: (a) => this.previa.set(a), error: () => {} });
      },
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }

  ngOnDestroy(): void {
    this.observadorTamanho?.disconnect();
    clearTimeout(this.fimAbertura);
    document.documentElement.classList.remove('em-abertura', 'revelando');
  }

  protected aoRevelar(revelar: boolean): void {
    document.documentElement.classList.toggle('revelando', revelar);
  }

  /** Clique na foto da capa: volta para a tela inicial de Campo Preto. */
  protected reverAbertura(): void {
    if (this.abertura() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    clearTimeout(this.fimAbertura);
    const comecar = () => {
      document.documentElement.classList.add('em-abertura', 'revelando');
      this.aberturaReversa.set(true);
      this.abertura.set(true);
    };
    if (window.scrollY > 4) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(comecar, 450);
    } else {
      comecar();
    }
  }

  protected aoConcluir(): void {
    this.aberturaReversa.set(false);
    sessionStorage.setItem(CHAVE_ABERTURA, 'sim');
    this.abertura.set(false);
    // espera as entradas em sequência terminarem antes de soltar a página
    this.fimAbertura = setTimeout(() => document.documentElement.classList.remove('em-abertura', 'revelando'), 1600);
  }

  protected mudarZoom(passo: number): void {
    const novo = Math.round((this.zoomAtual() + passo) * 10) / 10;
    this.zoomManual.set(Math.min(this.ZOOM_MAX, Math.max(this.ZOOM_MIN, novo)));
  }

  /** Tamanho em que a árvore inteira cabe na largura do card (no máximo 100%). */
  private ajustarZoom(): void {
    const caixa = this.caixaPrevia()?.nativeElement;
    const conteudo = this.conteudoPrevia()?.nativeElement;
    if (!caixa || !conteudo) return;
    // a largura na tela já vem com o zoom atual: dividindo, temos a largura real da árvore
    const larguraReal = conteudo.getBoundingClientRect().width / this.zoomAtual();
    if (!larguraReal) return;
    const cabe = (caixa.clientWidth - 4) / larguraReal;
    const ajuste = Math.min(1, Math.max(this.ZOOM_MIN, Math.floor(cabe * 100) / 100));
    if (Math.abs(ajuste - this.zoomAjustado()) > 0.005) this.zoomAjustado.set(ajuste);
  }

  protected rolar(direcao: number): void {
    const el = this.faixa()?.nativeElement;
    if (el) el.scrollBy({ left: direcao * el.clientWidth * 0.8, behavior: 'smooth' });
  }
}
