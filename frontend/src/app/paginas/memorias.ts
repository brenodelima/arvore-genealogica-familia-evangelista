import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FotoComponent } from '../componentes/foto';
import { IconeComponent } from '../componentes/icone';
import { ApiService } from '../core/api.service';
import { Foto } from '../core/models';
import { dataBR, mensagemDeErro } from '../core/util';

/** Galeria com todas as fotos aprovadas; clicar abre a foto em tamanho grande. */
@Component({
  selector: 'app-memorias',
  imports: [RouterLink, FotoComponent, IconeComponent],
  template: `
    <div class="titulo-pagina">
      <div>
        <h1>Memórias da Família</h1>
        <p>{{ fotos().length }} foto(s). Cada familiar pode ter até 2 fotos, enviadas na página dele.</p>
      </div>
    </div>

    @if (erro()) {
      <p class="erro">{{ erro() }}</p>
    } @else if (carregando()) {
      <p class="vazio">Carregando…</p>
    } @else {
      <div class="galeria">
        @for (f of fotos(); track f.id; let i = $index) {
          <figure (click)="aberta.set(i)">
            <app-foto class="foto" [fotoId]="f.id" [alt]="f.legenda || f.pessoaNome" />
            <figcaption>
              <b>{{ f.pessoaNome }}</b>
              @if (f.legenda) { <span>{{ f.legenda }}</span> }
            </figcaption>
          </figure>
        } @empty {
          <div class="painel vazio-bloco">
            <app-icone nome="camera" [tamanho]="36" />
            <p>Ainda não há fotos aprovadas. Abra a página de um familiar e use “Enviar foto”.</p>
            <a class="btn secundario" routerLink="/familia">Ver os familiares</a>
          </div>
        }
      </div>
    }

    @if (atual(); as f) {
      <div class="visor" (click)="aberta.set(null)">
        <button class="fechar" aria-label="Fechar"><app-icone nome="fechar" [tamanho]="22" /></button>
        <button class="nav esq" (click)="mover(-1, $event)" aria-label="Anterior"><app-icone nome="esquerda" [tamanho]="26" /></button>
        <figure (click)="$event.stopPropagation()">
          <app-foto class="grande" [fotoId]="f.id" [alt]="f.legenda || f.pessoaNome" />
          <figcaption>
            <a [routerLink]="['/pessoa', f.pessoaId]">{{ f.pessoaNome }}</a>
            @if (f.legenda) { — {{ f.legenda }} }
            <small>Enviada em {{ dataBR(f.criadoEm) }}</small>
          </figcaption>
        </figure>
        <button class="nav dir" (click)="mover(1, $event)" aria-label="Próxima"><app-icone nome="direita" [tamanho]="26" /></button>
      </div>
    }
  `,
  styles: `
    .galeria { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 18px; }
    .galeria figure {
      margin: 0; cursor: pointer; overflow: hidden; background: #fff; border-radius: 16px;
      border: 1px solid var(--borda); box-shadow: var(--sombra); transition: transform .15s, box-shadow .15s;
    }
    .galeria figure:hover { transform: translateY(-3px); box-shadow: var(--sombra-forte); }
    .galeria .foto { width: 100%; aspect-ratio: 4 / 3; display: flex; }
    .galeria figcaption { display: flex; flex-direction: column; padding: 10px 14px 12px; font-size: .86rem; }
    .galeria figcaption span { color: var(--cinza); font-size: .8rem; }
    .vazio-bloco { grid-column: 1 / -1; text-align: center; color: var(--cinza); }
    .visor {
      position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; gap: 12px;
      background: rgba(12, 24, 45, .88); padding: 24px;
    }
    .visor figure { margin: 0; display: flex; flex-direction: column; align-items: center; max-width: 100%; }
    .visor .grande { max-width: min(1000px, 80vw); max-height: 78vh; background: transparent; border-radius: 12px; }
    .visor .grande ::ng-deep img { object-fit: contain; max-height: 78vh; }
    .visor figcaption { color: #e7ebf3; margin-top: 12px; text-align: center; display: flex; flex-direction: column; gap: 2px; }
    .visor figcaption a { color: var(--ouro-claro); font-weight: 600; }
    .visor small { color: #9fa9bd; }
    .visor button { background: rgba(255,255,255,.1); border: none; color: #fff; border-radius: 50%; display: inline-flex; padding: 10px; }
    .visor button:hover { background: rgba(255,255,255,.2); }
    .fechar { position: absolute; top: 18px; right: 18px; }
    @media (max-width: 700px) { .nav { display: none !important; } .galeria { grid-template-columns: repeat(2, 1fr); gap: 10px; } }
  `,
})
export class MemoriasPage {
  private api = inject(ApiService);

  protected readonly fotos = signal<Foto[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly aberta = signal<number | null>(null);
  protected readonly atual = computed(() => {
    const i = this.aberta();
    return i === null ? null : (this.fotos()[i] ?? null);
  });
  protected readonly dataBR = dataBR;

  constructor() {
    this.api.memorias(500).subscribe({
      next: (lista) => {
        this.fotos.set(lista);
        this.carregando.set(false);
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }

  protected mover(passo: number, evento?: Event): void {
    evento?.stopPropagation();
    const i = this.aberta();
    const total = this.fotos().length;
    if (i !== null && total) this.aberta.set((i + passo + total) % total);
  }

  @HostListener('document:keydown', ['$event'])
  protected tecla(e: KeyboardEvent): void {
    if (this.aberta() === null) return;
    if (e.key === 'Escape') this.aberta.set(null);
    if (e.key === 'ArrowLeft') this.mover(-1);
    if (e.key === 'ArrowRight') this.mover(1);
  }
}
