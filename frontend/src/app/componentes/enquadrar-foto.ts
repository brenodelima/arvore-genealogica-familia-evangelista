import { Component, ElementRef, OnDestroy, computed, effect, input, output, signal, viewChild } from '@angular/core';

/** Proporção do recorte (largura / altura): retrato, como a foto aparece na página da pessoa. */
const PROPORCAO = 5 / 6;
/** Tamanho máximo do arquivo gerado (a foto é regravada em JPEG). */
const SAIDA_LARGURA = 1000;
const ZOOM_MAXIMO = 5;

/**
 * Janela para reenquadrar a foto antes de enviar: arrastar para posicionar, zoom (barra, roda do mouse
 * ou pinça no celular) e girar de 90 em 90 graus. O círculo tracejado mostra como o rosto aparece nos
 * cartões da árvore. Devolve a foto recortada como um novo arquivo JPEG.
 */
@Component({
  selector: 'app-enquadrar-foto',
  template: `
    <div class="fundo" (click)="cancelar.emit()"></div>
    <div class="janela" role="dialog" aria-modal="true" aria-labelledby="titulo-enquadrar">
      <h2 id="titulo-enquadrar">Enquadrar a foto</h2>
      <p class="dica">Arraste a foto para posicionar e use o zoom para aproximar. O círculo mostra como o rosto aparece na árvore.</p>

      <div #moldura class="moldura" [style.width.px]="largura()" [style.height.px]="altura()"
        (pointerdown)="tocar($event)" (pointermove)="mover($event)" (pointerup)="soltar($event)" (pointercancel)="soltar($event)"
        (wheel)="rodar($event)" [class.arrastando]="arrastando()">
        @if (url(); as u) {
          <img [src]="u" alt="Foto a enquadrar" draggable="false"
            [style.width.px]="larguraImg()" [style.height.px]="alturaImg()"
            [style.transform]="'translate(' + x() + 'px, ' + y() + 'px)'" />
        } @else {
          <span class="carregando">Carregando a foto…</span>
        }
        <span class="grade"></span>
        <span class="circulo" [style.width.px]="largura()" [style.height.px]="largura()" [style.top.px]="(altura() - largura()) / 2"></span>
      </div>

      <div class="controles">
        <label class="zoom">
          <span aria-hidden="true">−</span>
          <input type="range" min="1" [max]="zoomMaximo" step="0.01" [value]="zoom()" (input)="zoomPelaBarra($event)" aria-label="Zoom" />
          <span aria-hidden="true">+</span>
        </label>
        <button type="button" class="btn secundario pequeno" (click)="girar()" title="Girar 90 graus">⟳ Girar</button>
        <button type="button" class="btn secundario pequeno" (click)="centralizar()">Centralizar</button>
      </div>

      @if (erro()) { <p class="erro">{{ erro() }}</p> }
      <div class="acoes">
        <button type="button" class="btn" (click)="confirmar()" [disabled]="!url() || gerando()">{{ gerando() ? 'Preparando…' : 'Usar este enquadramento' }}</button>
        <button type="button" class="btn secundario" (click)="cancelar.emit()">Cancelar</button>
      </div>
    </div>
  `,
  styles: `
    :host { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; }
    .fundo { position: absolute; inset: 0; background: rgba(12, 24, 45, .62); backdrop-filter: blur(3px); }
    .janela {
      position: relative; width: min(440px, 100%); max-height: calc(100dvh - 32px); overflow: auto;
      background: #fffdf8; border-radius: 20px; padding: 20px 22px 22px; box-shadow: 0 30px 70px rgba(0,0,0,.4);
      display: flex; flex-direction: column; align-items: center; gap: 12px;
      animation: surgir .25s ease-out;
    }
    @keyframes surgir { from { opacity: 0; transform: translateY(12px) scale(.98); } }
    h2 { margin: 0; font-family: var(--serifa); }
    .dica { margin: 0; font-size: .84rem; color: var(--cinza); text-align: center; }
    .moldura {
      position: relative; overflow: hidden; border-radius: 12px; background: #1d2433; touch-action: none; cursor: grab;
      box-shadow: 0 0 0 3px var(--ouro-claro); user-select: none; flex-shrink: 0;
    }
    .moldura.arrastando { cursor: grabbing; }
    img { position: absolute; left: 0; top: 0; max-width: none; transform-origin: 0 0; pointer-events: none; }
    .carregando { position: absolute; inset: 0; display: grid; place-items: center; color: #e6dcc8; font-size: .85rem; }
    .circulo {
      position: absolute; left: 0; border-radius: 50%; pointer-events: none;
      border: 2px dashed rgba(255, 255, 255, .85); box-shadow: 0 0 0 999px rgba(12, 24, 45, .28);
    }
    .grade {
      position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .2s;
      background:
        linear-gradient(to right, transparent calc(33.33% - .5px), rgba(255,255,255,.5) 33.33%, transparent calc(33.33% + .5px),
          transparent calc(66.66% - .5px), rgba(255,255,255,.5) 66.66%, transparent calc(66.66% + .5px)),
        linear-gradient(to bottom, transparent calc(33.33% - .5px), rgba(255,255,255,.5) 33.33%, transparent calc(33.33% + .5px),
          transparent calc(66.66% - .5px), rgba(255,255,255,.5) 66.66%, transparent calc(66.66% + .5px));
    }
    .arrastando .grade { opacity: 1; }
    .controles { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center; width: 100%; }
    .zoom { flex: 1 1 180px; display: flex; flex-direction: row; align-items: center; gap: 8px; font-weight: 700; color: var(--cinza); }
    .zoom input { flex: 1; accent-color: var(--ouro); padding: 0; border: 0; box-shadow: none; }
    .acoes { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
  `,
})
export class EnquadrarFotoComponent implements OnDestroy {
  /** O arquivo escolhido pela pessoa. */
  readonly arquivo = input.required<File>();
  readonly concluido = output<File>();
  readonly cancelar = output<void>();

  private readonly moldura = viewChild.required<ElementRef<HTMLDivElement>>('moldura');

  protected readonly zoomMaximo = ZOOM_MAXIMO;
  protected readonly largura = signal(Math.min(320, Math.floor(window.innerWidth - 80)));
  protected readonly altura = computed(() => Math.round(this.largura() / PROPORCAO));

  /** Imagem de origem já girada (um canvas) e o endereço dela para o <img>. */
  private fonte: HTMLCanvasElement | null = null;
  protected readonly url = signal<string | null>(null);
  private readonly natural = signal({ w: 1, h: 1 });

  protected readonly zoom = signal(1);
  protected readonly x = signal(0);
  protected readonly y = signal(0);
  protected readonly arrastando = signal(false);
  protected readonly gerando = signal(false);
  protected readonly erro = signal<string | null>(null);

  /** Escala que faz a foto cobrir a moldura inteira (zoom 1). */
  private readonly escalaMinima = computed(() =>
    Math.max(this.largura() / this.natural().w, this.altura() / this.natural().h));
  private readonly escala = computed(() => this.escalaMinima() * this.zoom());
  protected readonly larguraImg = computed(() => this.natural().w * this.escala());
  protected readonly alturaImg = computed(() => this.natural().h * this.escala());

  private readonly toques = new Map<number, { x: number; y: number }>();
  private distanciaPinca = 0;

  constructor() {
    effect(() => {
      const arquivo = this.arquivo();
      this.carregar(arquivo);
    });
  }

  ngOnDestroy(): void {
    this.trocarUrl(null);
  }

  // ------------------------------------------------------------------ carregar e girar

  private carregar(arquivo: File): void {
    const endereco = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      // O navegador já aplica a orientação gravada pela câmera (EXIF) ao desenhar
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      URL.revokeObjectURL(endereco);
      this.usarFonte(canvas);
    };
    img.onerror = () => {
      URL.revokeObjectURL(endereco);
      this.erro.set('Não foi possível abrir esta imagem. Use uma foto JPG, PNG ou WEBP.');
    };
    img.src = endereco;
  }

  private usarFonte(canvas: HTMLCanvasElement): void {
    this.fonte = canvas;
    this.natural.set({ w: canvas.width, h: canvas.height });
    canvas.toBlob((blob) => {
      if (blob) this.trocarUrl(URL.createObjectURL(blob));
      this.centralizar();
    }, 'image/jpeg', 0.92);
  }

  private trocarUrl(nova: string | null): void {
    const antiga = this.url();
    if (antiga) URL.revokeObjectURL(antiga);
    this.url.set(nova);
  }

  protected girar(): void {
    const f = this.fonte;
    if (!f) return;
    const c = document.createElement('canvas');
    c.width = f.height;
    c.height = f.width;
    const ctx = c.getContext('2d')!;
    ctx.translate(c.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(f, 0, 0);
    this.usarFonte(c);
  }

  protected centralizar(): void {
    this.zoom.set(1);
    this.x.set((this.largura() - this.larguraImg()) / 2);
    this.y.set((this.altura() - this.alturaImg()) / 2);
  }

  // ------------------------------------------------------------------ arrastar e zoom

  /** Mantém a foto cobrindo a moldura (sem sobrar fundo). */
  private limitar(x: number, y: number): void {
    this.x.set(Math.min(0, Math.max(this.largura() - this.larguraImg(), x)));
    this.y.set(Math.min(0, Math.max(this.altura() - this.alturaImg(), y)));
  }

  /** Aplica um novo zoom mantendo parado o ponto (px, py) da moldura. */
  private aplicarZoom(novo: number, px = this.largura() / 2, py = this.altura() / 2): void {
    const z = Math.min(ZOOM_MAXIMO, Math.max(1, novo));
    const antes = this.escala();
    const ix = (px - this.x()) / antes;
    const iy = (py - this.y()) / antes;
    this.zoom.set(z);
    const depois = this.escala();
    this.limitar(px - ix * depois, py - iy * depois);
  }

  protected zoomPelaBarra(e: Event): void {
    this.aplicarZoom(+(e.target as HTMLInputElement).value);
  }

  protected rodar(e: WheelEvent): void {
    e.preventDefault();
    const r = this.moldura().nativeElement.getBoundingClientRect();
    this.aplicarZoom(this.zoom() * Math.exp(-e.deltaY / 600), e.clientX - r.left, e.clientY - r.top);
  }

  protected tocar(e: PointerEvent): void {
    this.moldura().nativeElement.setPointerCapture(e.pointerId);
    this.toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.arrastando.set(true);
    if (this.toques.size === 2) this.distanciaPinca = this.distancia();
  }

  protected mover(e: PointerEvent): void {
    const anterior = this.toques.get(e.pointerId);
    if (!anterior) return;
    const atual = { x: e.clientX, y: e.clientY };
    this.toques.set(e.pointerId, atual);
    if (this.toques.size >= 2) {
      // Pinça: aproxima/afasta em torno do ponto entre os dois dedos
      const d = this.distancia();
      if (this.distanciaPinca > 0) {
        const [a, b] = [...this.toques.values()];
        const r = this.moldura().nativeElement.getBoundingClientRect();
        this.aplicarZoom(this.zoom() * (d / this.distanciaPinca), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      }
      this.distanciaPinca = d;
      return;
    }
    this.limitar(this.x() + atual.x - anterior.x, this.y() + atual.y - anterior.y);
  }

  protected soltar(e: PointerEvent): void {
    this.toques.delete(e.pointerId);
    this.distanciaPinca = this.toques.size === 2 ? this.distancia() : 0;
    if (!this.toques.size) this.arrastando.set(false);
  }

  private distancia(): number {
    const [a, b] = [...this.toques.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  // ------------------------------------------------------------------ gerar o recorte

  protected confirmar(): void {
    const f = this.fonte;
    if (!f) return;
    this.gerando.set(true);
    const s = this.escala();
    const sx = -this.x() / s;
    const sy = -this.y() / s;
    const sw = this.largura() / s;
    const sh = this.altura() / s;
    // Não aumenta além da resolução original; no máximo SAIDA_LARGURA de largura
    const largura = Math.max(1, Math.round(Math.min(SAIDA_LARGURA, sw)));
    const altura = Math.round(largura / PROPORCAO);
    const c = document.createElement('canvas');
    c.width = largura;
    c.height = altura;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(f, sx, sy, sw, sh, 0, 0, largura, altura);
    c.toBlob((blob) => {
      this.gerando.set(false);
      if (!blob) {
        this.erro.set('Não foi possível preparar a foto. Tente outra imagem.');
        return;
      }
      const nome = this.arquivo().name.replace(/\.[^.]+$/, '') + '-enquadrada.jpg';
      this.concluido.emit(new File([blob], nome, { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.9);
  }
}
