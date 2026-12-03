import { Component, ElementRef, HostListener, OnDestroy, afterNextRender, input, output, viewChild } from '@angular/core';
import { IconeComponent } from './icone';
import { LogoArvoreComponent } from './ilustracoes';

/** Fração do caminho a partir da qual o site começa a se formar atrás da foto. */
const INICIO_REVELACAO = 0.55;
/** Quanto de rolagem (em pixels de roda do mouse) leva a foto do começo ao fim. */
const ROLAGEM_TOTAL = 1100;
/** Duração da transição quando a pessoa clica em "Visualizar nossa família". */
const DURACAO_AUTOMATICA = 1900;

const limitar = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const misturar = (a: number, b: number, t: number) => a + (b - a) * t;
const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Abertura do site: a foto de Campo Preto em tela cheia. Ao rolar (ou clicar no botão) a foto
 * encolhe como um vídeo até se encaixar no card da capa, enquanto o site se forma atrás dela.
 * A rolagem controla o quadro a quadro (dá para voltar); o botão toca a transição inteira.
 */
@Component({
  selector: 'app-abertura',
  host: { '[class.reverso]': 'reverso()' },
  imports: [IconeComponent, LogoArvoreComponent],
  template: `
    <div class="foto" #foto>
      <img #imagem src="campo-preto.jpg" alt="Pôr do sol em Campo Preto, Arneiroz (CE)" />
      <div class="veu" #veu></div>
      <div class="veu-capa" #veuCapa></div>
    </div>

    <div class="texto" #texto>
      <app-logo-arvore [tamanho]="128" class="logo" />
      <h1>Família <span>Evangelista</span></h1>
      <p>Nossa história começa em <b>Campo Preto</b>, Arneiroz (CE).</p>
      <button class="btn dourado entrar" (click)="visualizar()">
        Visualizar nossa família <app-icone nome="seta" [tamanho]="18" />
      </button>
      <span class="dica"><span class="mouse"><span></span></span> ou role para baixo</span>
    </div>

    <button class="pular" (click)="pular()" #pularBotao>Pular</button>
  `,
  styles: `
    :host { position: fixed; inset: 0; z-index: 200; display: block; overflow: hidden; touch-action: none; }
    .foto { position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; overflow: hidden; will-change: left, top, width, height; box-shadow: 0 20px 50px rgba(12,24,45,.35); }
    .foto img { width: 100%; height: 100%; object-fit: cover; display: block; transform-origin: 50% 40%; will-change: transform; }
    .veu { position: absolute; inset: 0; background:
      radial-gradient(ellipse at 50% 50%, rgba(12,24,45,.38) 0%, rgba(12,24,45,.6) 65%, rgba(12,24,45,.82) 100%),
      linear-gradient(0deg, rgba(12,24,45,.7) 0%, rgba(12,24,45,0) 45%); }
    /* mesmo degradê do card da capa: a troca no final fica invisível */
    .veu-capa { position: absolute; inset: 0; opacity: 0; background:
      linear-gradient(90deg, rgba(12,24,45,.78) 0%, rgba(12,24,45,.35) 50%, rgba(12,24,45,.05) 100%),
      linear-gradient(0deg, rgba(12,24,45,.45) 0%, rgba(12,24,45,0) 40%); }

    .texto {
      position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; padding: 24px; color: #fff; pointer-events: none;
    }
    .texto > * { opacity: 0; animation: surgir 1.1s cubic-bezier(.2,.7,.2,1) forwards; }
    .texto .logo { animation-delay: .3s; }
    .texto h1 { animation-delay: .6s; }
    .texto p { animation-delay: .9s; }
    .texto .entrar { animation-delay: 1.2s; }
    .texto .dica { animation-delay: 1.6s; }
    :host(.reverso) .texto > *, :host(.reverso) .pular { animation: none; opacity: 1; }
    @keyframes surgir { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }

    h1 { font-family: var(--serifa); font-size: clamp(2.6rem, 7vw, 5rem); line-height: 1.02; margin: 14px 0 0; color: #fff; text-shadow: 0 4px 30px rgba(0,0,0,.35); }
    h1 span { display: block; background: var(--ouro-gradiente); -webkit-background-clip: text; background-clip: text; color: transparent; }
    p { font-size: clamp(1rem, 2.2vw, 1.2rem); color: #eef0f6; margin: 16px 0 30px; text-shadow: 0 2px 12px rgba(0,0,0,.5); }
    p b { color: var(--ouro-claro); font-weight: 600; }
    .entrar { pointer-events: auto; padding: 14px 28px; font-size: 1.02rem; border-radius: 999px; box-shadow: 0 10px 30px rgba(201,150,59,.45); }
    .dica { display: inline-flex; align-items: center; gap: 10px; margin-top: 26px; font-size: .85rem; color: #d9deea; }
    .mouse { width: 22px; height: 34px; border: 2px solid rgba(243,212,138,.8); border-radius: 12px; display: inline-flex; justify-content: center; padding-top: 6px; }
    .mouse span { width: 3px; height: 7px; border-radius: 2px; background: var(--ouro-claro); animation: rodinha 1.6s ease-in-out infinite; }
    @keyframes rodinha { 0% { opacity: 0; transform: translateY(-3px); } 40% { opacity: 1; } 100% { opacity: 0; transform: translateY(9px); } }

    .pular {
      position: fixed; top: 18px; right: 20px; padding: 7px 16px; border-radius: 999px; font-size: .82rem;
      background: rgba(12,24,45,.35); color: #e7ebf3; border: 1px solid rgba(255,255,255,.25); backdrop-filter: blur(6px);
      opacity: 0; animation: surgir .8s 1.8s forwards;
    }
    .pular:hover { background: rgba(12,24,45,.6); }

    @media (max-width: 700px) {
      .entrar { padding: 12px 22px; }
      .dica { font-size: .8rem; }
    }
  `,
})
export class AberturaComponent implements OnDestroy {
  /** Card da capa, onde a foto termina. */
  readonly destino = input.required<HTMLElement>();
  /** Começa encaixada no card e volta para a tela cheia (clique na foto da capa). */
  readonly reverso = input(false);
  /** O site deve começar (ou parar) de se formar. */
  readonly revelar = output<boolean>();
  readonly concluida = output<void>();

  private foto = viewChild.required<ElementRef<HTMLElement>>('foto');
  private imagem = viewChild.required<ElementRef<HTMLElement>>('imagem');
  private veu = viewChild.required<ElementRef<HTMLElement>>('veu');
  private veuCapa = viewChild.required<ElementRef<HTMLElement>>('veuCapa');
  private texto = viewChild.required<ElementRef<HTMLElement>>('texto');
  private pularBotao = viewChild.required<ElementRef<HTMLElement>>('pularBotao');

  /** Posição atual (0 = tela cheia, 1 = encaixada no card) e para onde a rolagem quer ir. */
  private p = 0;
  private alvo = 0;
  private automatico: { inicio: number; de: number; para: number; duracao: number } | null = null;
  private revelando = false;
  private terminou = false;
  private quadro = 0;
  private abertoEm = performance.now();
  private toqueY: number | null = null;
  private ociosa: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => {
      window.scrollTo(0, 0);
      this.abertoEm = performance.now();
      if (this.reverso()) {
        // o site já está formado; a foto sai do card e cresce até a tela cheia
        this.p = this.alvo = 1;
        this.revelando = true;
        this.abertoEm -= 5000; // sem o zoom de entrada
        this.automatico = { inicio: performance.now(), de: 1, para: 0, duracao: DURACAO_AUTOMATICA };
      }
      this.quadro = requestAnimationFrame(this.passo);
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.quadro);
    clearTimeout(this.ociosa);
  }

  /** Toca a transição completa (botão, Enter, seta para baixo). */
  visualizar(): void {
    if (this.automatico || this.terminou) return;
    this.automatico = { inicio: performance.now(), de: this.p, para: 1, duracao: Math.max(700, DURACAO_AUTOMATICA * (1 - this.p)) };
  }

  pular(): void {
    this.p = this.alvo = 1;
    this.aplicar(1);
    this.concluir();
  }

  // ---- rolagem: a roda do mouse e o dedo controlam o "vídeo"
  @HostListener('wheel', ['$event'])
  protected roda(e: WheelEvent): void {
    e.preventDefault();
    this.mover(e.deltaY / ROLAGEM_TOTAL);
  }

  @HostListener('touchstart', ['$event'])
  protected toqueInicio(e: TouchEvent): void {
    this.toqueY = e.touches[0]?.clientY ?? null;
  }

  @HostListener('touchmove', ['$event'])
  protected toqueMove(e: TouchEvent): void {
    const y = e.touches[0]?.clientY;
    if (y === undefined || this.toqueY === null) return;
    e.preventDefault();
    this.mover((this.toqueY - y) / (window.innerHeight * 0.9));
    this.toqueY = y;
  }

  @HostListener('document:keydown', ['$event'])
  protected tecla(e: KeyboardEvent): void {
    if (['ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) {
      e.preventDefault();
      this.visualizar();
    } else if (e.key === 'Escape') {
      this.pular();
    }
  }

  private mover(delta: number): void {
    if (this.automatico || this.terminou) return;
    this.alvo = limitar(this.alvo + delta);
    // Parou de rolar depois da metade: termina sozinho, para ninguém ficar preso no meio
    clearTimeout(this.ociosa);
    this.ociosa = setTimeout(() => {
      if (this.alvo > 0.6) this.visualizar();
    }, 700);
  }

  // ---- animação quadro a quadro
  private readonly passo = (agora: number) => {
    if (this.automatico) {
      const t = limitar((agora - this.automatico.inicio) / this.automatico.duracao);
      this.p = misturar(this.automatico.de, this.automatico.para, suave(t));
      this.alvo = this.p;
      if (t >= 1 && this.automatico.para === 0) this.automatico = null; // voltou à tela cheia
    } else {
      this.p += (this.alvo - this.p) * 0.12;
      if (Math.abs(this.alvo - this.p) < 0.0005) this.p = this.alvo;
    }
    this.aplicar(agora);
    if (this.p >= 0.999 && this.automatico?.para !== 0) {
      this.concluir();
      return;
    }
    this.quadro = requestAnimationFrame(this.passo);
  };

  private aplicar(agora: number): void {
    const p = this.p;
    const destino = this.destino().getBoundingClientRect();
    const raio = parseFloat(getComputedStyle(this.destino()).borderTopLeftRadius) || 0;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const foto = this.foto().nativeElement.style;
    foto.left = `${misturar(0, destino.left, p)}px`;
    foto.top = `${misturar(0, destino.top, p)}px`;
    foto.width = `${misturar(vw, destino.width, p)}px`;
    foto.height = `${misturar(vh, destino.height, p)}px`;
    foto.borderRadius = `${misturar(0, raio, p)}px`;

    // Zoom lento de abertura (como o primeiro plano de um vídeo) que some ao encaixar
    const entrada = suave(limitar((agora - this.abertoEm) / 5000));
    const escala = 1 + (0.06 + 0.1 * (1 - entrada)) * (1 - p);
    const imagem = this.imagem().nativeElement.style;
    imagem.transform = `scale(${escala})`;
    imagem.objectPosition = `center ${misturar(34, 12, p)}%`;

    this.veu().nativeElement.style.opacity = String(1 - limitar(p / 0.5));
    this.veuCapa().nativeElement.style.opacity = String(limitar((p - 0.35) / 0.65));

    const texto = this.texto().nativeElement.style;
    texto.opacity = String(1 - limitar(p / 0.28));
    texto.transform = `translateY(${-p * 90}px) scale(${1 - p * 0.08})`;
    this.pularBotao().nativeElement.style.visibility = p > 0.3 ? 'hidden' : 'visible';

    const revelar = p >= INICIO_REVELACAO;
    if (revelar !== this.revelando) {
      this.revelando = revelar;
      this.revelar.emit(revelar);
    }
  }

  private concluir(): void {
    if (this.terminou) return;
    this.terminou = true;
    cancelAnimationFrame(this.quadro);
    clearTimeout(this.ociosa);
    if (!this.revelando) this.revelar.emit(true);
    this.concluida.emit();
  }
}
