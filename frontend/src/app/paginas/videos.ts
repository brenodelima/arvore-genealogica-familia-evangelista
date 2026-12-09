import { Component, HostListener, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { BuscaPessoaComponent } from '../componentes/busca-pessoa';
import { FotoComponent } from '../componentes/foto';
import { IconeComponent } from '../componentes/icone';
import { ApiService } from '../core/api.service';
import { PessoaResumo, Video } from '../core/models';
import { SessaoService } from '../core/sessao.service';
import { iniciais, mensagemDeErro, nomeAbreviado, primeiroApelido, textoOuNulo } from '../core/util';

const CODIGO_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;

/** Código do vídeo a partir do link do YouTube (o servidor confere de novo ao salvar). */
function codigoDoLink(link: string): string | null {
  const texto = link.trim();
  if (CODIGO_YOUTUBE.test(texto)) return texto;
  const achado =
    texto.match(/youtu\.be\/([A-Za-z0-9_-]{11})/) ??
    texto.match(/youtube(?:-nocookie)?\.com\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/) ??
    texto.match(/youtube\.com\/.*[?&]v=([A-Za-z0-9_-]{11})/);
  return achado ? achado[1] : null;
}

interface Formulario {
  id: number | null;
  link: string;
  titulo: string;
  descricao: string;
  pessoas: PessoaResumo[];
}

/**
 * Vídeos da família (YouTube) como uma galeria histórica: assistidos aqui mesmo, com quem aparece em cada um.
 * Todos assistem; o administrador cadastra, altera e exclui.
 */
@Component({
  selector: 'app-videos',
  imports: [FormsModule, RouterLink, BuscaPessoaComponent, FotoComponent, IconeComponent],
  template: `
    <div class="titulo-pagina">
      <div>
        <h1>Vídeos da Família</h1>
        <p>Histórias contadas por quem viveu. {{ videos().length }} vídeo(s).</p>
      </div>
      @if (sessao.admin() && !formulario()) {
        <button class="btn" (click)="novo()"><app-icone nome="video" [tamanho]="18" /> Adicionar vídeo</button>
      }
    </div>

    @if (formulario(); as f) {
      <form class="painel formulario" (ngSubmit)="salvar()">
        <h2>{{ f.id ? 'Editar vídeo' : 'Novo vídeo' }}</h2>
        <div class="linha">
          <div class="campos">
            <label>Link do vídeo no YouTube
              <input name="link" [(ngModel)]="f.link" required placeholder="https://www.youtube.com/watch?v=…" />
            </label>
            <label>Título
              <input name="titulo" [(ngModel)]="f.titulo" required maxlength="200" placeholder="Ex.: Tia Noca conta a fundação do Campo Preto" />
            </label>
            <label>Descrição
              <textarea name="descricao" [(ngModel)]="f.descricao" rows="4" maxlength="4000"
                placeholder="Quando e onde foi gravado, do que se fala…"></textarea>
            </label>
          </div>
          <div class="previa-link">
            @if (codigoFormulario(); as codigo) {
              <img [src]="miniatura(codigo)" alt="Miniatura do vídeo" />
            } @else {
              <div class="sem-previa"><app-icone nome="video" [tamanho]="34" /><span>A miniatura aparece quando o link for reconhecido.</span></div>
            }
          </div>
        </div>

        <div class="quem">
          <span class="rotulo">Quem aparece no vídeo</span>
          <div class="chips">
            @for (p of f.pessoas; track p.id) {
              <span class="chip">
                <app-foto class="mini-foto" [fotoId]="p.fotoId" [iniciais]="iniciais(p)" [alt]="p.nomeCompleto" />
                {{ p.nomeCompleto }}
                <button type="button" (click)="tirarPessoa(p)" [attr.aria-label]="'Tirar ' + p.nomeCompleto">×</button>
              </span>
            }
          </div>
          <app-busca-pessoa placeholder="Buscar familiar para marcar…" [limparAoEscolher]="true"
            [excluir]="idsFormulario()" (selecionadaChange)="marcarPessoa($event)" />
        </div>

        @if (erroFormulario()) { <p class="erro">{{ erroFormulario() }}</p> }
        <div class="acoes">
          <button class="btn" type="submit" [disabled]="salvando()">{{ salvando() ? 'Salvando…' : 'Salvar' }}</button>
          <button class="btn secundario" type="button" (click)="formulario.set(null)">Cancelar</button>
        </div>
      </form>
    }

    @if (erro()) {
      <p class="erro">{{ erro() }}</p>
    } @else if (carregando()) {
      <p class="vazio">Carregando…</p>
    } @else {
      <div class="galeria">
        @for (v of videos(); track v.id) {
          <article class="video" (click)="abrir(v)" (keydown.enter)="abrir(v)" tabindex="0" [attr.aria-label]="'Assistir: ' + v.titulo">
            <div class="capa">
              <img [src]="miniatura(v.youtubeId)" [alt]="v.titulo" loading="lazy" />
              <span class="play"><app-icone nome="video" [tamanho]="30" /></span>
            </div>
            <div class="texto">
              <h3>{{ v.titulo }}</h3>
              @if (v.descricao) { <p>{{ v.descricao }}</p> }
              @if (v.pessoas.length) {
                <div class="rostos" [title]="nomes(v)">
                  @for (p of v.pessoas.slice(0, 5); track p.id) {
                    <app-foto class="rosto" [fotoId]="p.fotoId" [iniciais]="iniciais(p)" [alt]="p.nomeCompleto" />
                  }
                  <span>{{ resumoPessoas(v) }}</span>
                </div>
              }
            </div>
          </article>
        } @empty {
          <div class="painel vazio-bloco">
            <app-icone nome="video" [tamanho]="36" />
            <p>Ainda não há vídeos cadastrados.</p>
          </div>
        }
      </div>
    }

    @if (aberto(); as v) {
      <div class="visor" (click)="fechar()">
        <button class="fechar" aria-label="Fechar"><app-icone nome="fechar" [tamanho]="22" /></button>
        <div class="janela" (click)="$event.stopPropagation()">
          <div class="player">
            @if (enderecoPlayer(); as url) {
              <iframe [src]="url" [title]="v.titulo" allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
            }
          </div>
          <div class="info">
            <h2>{{ v.titulo }}</h2>
            @if (v.descricao) { <p class="descricao">{{ v.descricao }}</p> }
            @if (v.pessoas.length) {
              <span class="rotulo">Quem aparece</span>
              <div class="chips">
                @for (p of v.pessoas; track p.id) {
                  <a class="chip" [routerLink]="['/pessoa', p.id]">
                    <app-foto class="mini-foto" [fotoId]="p.fotoId" [iniciais]="iniciais(p)" [alt]="p.nomeCompleto" />
                    {{ primeiroApelido(p.apelido) || p.nomeCompleto }}
                  </a>
                }
              </div>
            }
            @if (sessao.admin()) {
              <div class="acoes">
                <button class="btn secundario pequeno" (click)="editar(v)">Editar</button>
                <button class="btn perigo pequeno" (click)="excluir(v)">Excluir</button>
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .titulo-pagina .btn { display: inline-flex; align-items: center; gap: 8px; }

    /* ---------- galeria */
    .galeria { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
    .video {
      background: #fff; border: 1px solid var(--borda); border-radius: 18px; overflow: hidden; cursor: pointer;
      box-shadow: var(--sombra); transition: transform .18s, box-shadow .18s; outline: none;
    }
    .video:hover, .video:focus-visible { transform: translateY(-3px); box-shadow: var(--sombra-forte); }
    .video:focus-visible { box-shadow: 0 0 0 3px var(--ouro-claro), var(--sombra-forte); }
    .capa { position: relative; aspect-ratio: 16 / 9; background: var(--marinho); overflow: hidden; }
    .capa img { width: 100%; height: 100%; object-fit: cover; display: block; filter: sepia(.18) saturate(.95); transition: transform .4s; }
    .video:hover .capa img { transform: scale(1.04); }
    .capa::after { content: ''; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(12,24,45,.5), rgba(12,24,45,0) 55%); }
    .play {
      position: absolute; z-index: 1; left: 50%; top: 50%; transform: translate(-50%, -50%);
      display: inline-flex; align-items: center; justify-content: center; width: 62px; height: 62px; border-radius: 50%;
      background: rgba(255,255,255,.92); color: #a87a2c; box-shadow: 0 6px 20px rgba(0,0,0,.3); transition: transform .2s;
    }
    .video:hover .play { transform: translate(-50%, -50%) scale(1.08); }
    .texto { padding: 14px 16px 16px; }
    .texto h3 { margin: 0; font-family: var(--serifa); font-size: 1.08rem; line-height: 1.3; color: var(--marinho); }
    .texto p {
      margin: 6px 0 0; font-size: .85rem; color: var(--cinza); line-height: 1.45;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .rostos { display: flex; align-items: center; margin-top: 12px; }
    .rosto { width: 30px; height: 30px; border-radius: 50%; border: 2px solid #fff; font-size: .62rem; margin-right: -8px; box-shadow: 0 0 0 1px var(--ouro-suave); }
    .rostos span { margin-left: 16px; font-size: .78rem; color: var(--cinza); line-height: 1.3; }

    /* ---------- formulário (administrador) */
    .formulario { margin-bottom: 24px; }
    .formulario h2 { margin-top: 0; }
    .linha { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 20px; }
    .campos { display: flex; flex-direction: column; gap: 12px; }
    .campos label { display: flex; flex-direction: column; gap: 5px; font-size: .85rem; font-weight: 600; color: var(--marinho); }
    .previa-link img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 12px; border: 1px solid var(--borda); }
    .sem-previa {
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; aspect-ratio: 16 / 9;
      border: 1px dashed var(--ouro-claro); border-radius: 12px; color: var(--cinza); font-size: .8rem; text-align: center; padding: 12px;
    }
    .quem { margin-top: 16px; display: flex; flex-direction: column; gap: 8px; }
    .rotulo { font-size: .8rem; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; color: #a87a2c; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .chip {
      display: inline-flex; align-items: center; gap: 7px; padding: 4px 10px 4px 4px; border-radius: 999px;
      background: #fcf8ef; border: 1px solid #f0e2c2; font-size: .82rem; color: var(--texto); text-decoration: none;
    }
    a.chip:hover { background: #f8efd9; }
    .chip button { border: 0; background: none; font-size: 1.1rem; line-height: 1; color: var(--cinza); padding: 0 2px; }
    .mini-foto { width: 26px; height: 26px; border-radius: 50%; font-size: .58rem; }
    .acoes { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 16px; }

    /* ---------- player */
    .visor {
      position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; padding: 24px;
      background: rgba(8,15,30,.86); backdrop-filter: blur(4px); overflow-y: auto;
    }
    .fechar { position: absolute; top: 14px; right: 16px; border: 0; background: none; color: #fff; }
    .janela { width: min(1040px, 100%); background: #fff; border-radius: 18px; overflow: hidden; box-shadow: 0 20px 60px rgba(0,0,0,.45); margin: auto; }
    .player { aspect-ratio: 16 / 9; background: #000; }
    .player iframe { width: 100%; height: 100%; border: 0; display: block; }
    .info { padding: 18px 22px 22px; }
    .info h2 { margin: 0 0 6px; font-size: 1.3rem; }
    .descricao { margin: 0 0 14px; white-space: pre-line; color: var(--texto); line-height: 1.55; }
    .info .rotulo { display: block; margin-bottom: 8px; }

    @media (max-width: 760px) {
      .linha { grid-template-columns: 1fr; }
      .visor { padding: 0; align-items: flex-start; }
      .janela { border-radius: 0; }
      .fechar { z-index: 1; top: 8px; right: 8px; background: rgba(0,0,0,.5); border-radius: 50%; padding: 6px; }
    }
  `,
})
export class VideosPage {
  private api = inject(ApiService);
  private router = inject(Router);
  private sanitizer = inject(DomSanitizer);
  protected sessao = inject(SessaoService);

  /** ?v=12 abre direto esse vídeo (link da página do familiar). */
  readonly v = input<string>();

  protected readonly videos = signal<Video[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly aberto = signal<Video | null>(null);
  protected readonly formulario = signal<Formulario | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erroFormulario = signal<string | null>(null);

  protected readonly iniciais = iniciais;
  protected readonly primeiroApelido = primeiroApelido;

  protected readonly enderecoPlayer = computed<SafeResourceUrl | null>(() => {
    const v = this.aberto();
    // o código é conferido antes de virar endereço confiável do player
    if (!v || !CODIGO_YOUTUBE.test(v.youtubeId)) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube-nocookie.com/embed/${v.youtubeId}?autoplay=1&rel=0&modestbranding=1`,
    );
  });
  protected readonly codigoFormulario = computed(() => {
    const f = this.formulario();
    return f ? codigoDoLink(f.link) : null;
  });
  protected readonly idsFormulario = computed(() => this.formulario()?.pessoas.map((p) => p.id) ?? []);

  constructor() {
    this.carregar();
  }

  private carregar(): void {
    this.api.videos().subscribe({
      next: (lista) => {
        this.videos.set(lista);
        this.carregando.set(false);
        const pedido = Number(this.v());
        if (pedido) {
          const v = lista.find((x) => x.id === pedido);
          if (v) this.aberto.set(v);
        }
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }

  protected miniatura(codigo: string): string {
    return `https://i.ytimg.com/vi/${codigo}/hqdefault.jpg`;
  }

  protected nomes(v: Video): string {
    return v.pessoas.map((p) => p.nomeCompleto).join(', ');
  }

  protected resumoPessoas(v: Video): string {
    const nomes = v.pessoas.map((p) => nomeAbreviado(p));
    return nomes.length <= 3 ? nomes.join(', ') : `${nomes.slice(0, 2).join(', ')} e mais ${nomes.length - 2}`;
  }

  protected abrir(v: Video): void {
    this.aberto.set(v);
  }

  @HostListener('document:keydown.escape')
  protected fechar(): void {
    if (!this.aberto()) return;
    this.aberto.set(null);
    if (this.v()) this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  // ---- administrador
  protected novo(): void {
    this.erroFormulario.set(null);
    this.formulario.set({ id: null, link: '', titulo: '', descricao: '', pessoas: [] });
  }

  protected editar(v: Video): void {
    this.aberto.set(null);
    this.erroFormulario.set(null);
    this.formulario.set({
      id: v.id,
      link: `https://www.youtube.com/watch?v=${v.youtubeId}`,
      titulo: v.titulo,
      descricao: v.descricao ?? '',
      pessoas: [...v.pessoas],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected marcarPessoa(p: PessoaResumo | null): void {
    const f = this.formulario();
    if (!p || !f || f.pessoas.some((x) => x.id === p.id)) return;
    this.formulario.set({ ...f, pessoas: [...f.pessoas, p] });
  }

  protected tirarPessoa(p: PessoaResumo): void {
    const f = this.formulario();
    if (f) this.formulario.set({ ...f, pessoas: f.pessoas.filter((x) => x.id !== p.id) });
  }

  protected salvar(): void {
    const f = this.formulario();
    if (!f) return;
    if (!codigoDoLink(f.link)) {
      this.erroFormulario.set('Não reconheci esse link. Cole o endereço do vídeo no YouTube.');
      return;
    }
    if (!f.titulo.trim()) {
      this.erroFormulario.set('Informe o título do vídeo.');
      return;
    }
    const dados = {
      link: f.link.trim(),
      titulo: f.titulo.trim(),
      descricao: textoOuNulo(f.descricao),
      pessoaIds: f.pessoas.map((p) => p.id),
    };
    this.salvando.set(true);
    this.erroFormulario.set(null);
    const pedido = f.id ? this.api.atualizarVideo(f.id, dados) : this.api.criarVideo(dados);
    pedido.subscribe({
      next: (salvo) => {
        this.salvando.set(false);
        this.formulario.set(null);
        this.videos.set(f.id ? this.videos().map((v) => (v.id === salvo.id ? salvo : v)) : [salvo, ...this.videos()]);
      },
      error: (e) => {
        this.salvando.set(false);
        this.erroFormulario.set(mensagemDeErro(e));
      },
    });
  }

  protected excluir(v: Video): void {
    if (!confirm(`Excluir o vídeo "${v.titulo}" do sistema? (O vídeo continua no YouTube.)`)) return;
    this.api.excluirVideo(v.id).subscribe({
      next: () => {
        this.aberto.set(null);
        this.videos.set(this.videos().filter((x) => x.id !== v.id));
      },
      error: (e) => alert(mensagemDeErro(e)),
    });
  }
}
