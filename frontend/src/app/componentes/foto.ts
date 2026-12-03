import { Component, Injectable, effect, inject, input, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';

/** Guarda as fotos já baixadas (a API exige token, então não dá para usar <img src> direto). */
@Injectable({ providedIn: 'root' })
export class CacheFotos {
  private api = inject(ApiService);
  private urls = new Map<number, Promise<string>>();

  url(id: number): Promise<string> {
    let url = this.urls.get(id);
    if (!url) {
      url = firstValueFrom(this.api.arquivoFoto(id)).then((blob) => URL.createObjectURL(blob));
      url.catch(() => this.urls.delete(id));
      this.urls.set(id, url);
    }
    return url;
  }

  esquecer(id: number): void {
    this.urls.get(id)?.then((u) => URL.revokeObjectURL(u)).catch(() => {});
    this.urls.delete(id);
  }
}

@Component({
  selector: 'app-foto',
  template: `
    @if (url(); as u) {
      <img [src]="u" [alt]="alt()" />
    } @else {
      <span class="sem-foto">{{ iniciais() }}</span>
    }
  `,
  styles: `
    :host { display: inline-flex; align-items: center; justify-content: center; overflow: hidden; background: linear-gradient(145deg, #f4ead3, #e6d6b2); }
    img { width: 100%; height: 100%; object-fit: cover; }
    .sem-foto { font-family: var(--serifa); font-weight: 700; color: #8d6420; font-size: 1.1em; letter-spacing: .5px; }
  `,
})
export class FotoComponent {
  private cache = inject(CacheFotos);

  readonly fotoId = input<number | null>(null);
  readonly iniciais = input('');
  readonly alt = input('');
  protected readonly url = signal<string | null>(null);

  constructor() {
    effect(() => {
      const id = this.fotoId();
      this.url.set(null);
      if (id) this.cache.url(id).then((u) => this.url.set(u)).catch(() => {});
    });
  }
}
