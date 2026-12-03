import { Component, DestroyRef, inject, input, model, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, switchMap, of, catchError } from 'rxjs';
import { ApiService } from '../core/api.service';
import { PessoaResumo } from '../core/models';
import { anos } from '../core/util';

/** Campo para escolher uma pessoa já cadastrada, buscando pelo nome. */
@Component({
  selector: 'app-busca-pessoa',
  template: `
    @if (selecionada(); as p) {
      <div class="escolhida">
        <span><b>{{ p.nomeCompleto }}</b> <small>{{ anosDe(p) }}</small></span>
        @if (!desabilitado()) {
          <button type="button" class="btn-link" (click)="limpar()">trocar</button>
        }
      </div>
    } @else {
      <div class="campo">
        <input type="search" [placeholder]="placeholder()" [value]="termo()" (input)="digitar($any($event.target).value)"
          (focus)="aberto.set(true)" (blur)="fecharDepois()" autocomplete="off" />
        @if (aberto() && termo().length >= 2) {
          <ul class="lista">
            @for (p of resultados(); track p.id) {
              <li><button type="button" (mousedown)="escolher(p)">
                <b>{{ p.nomeCompleto }}</b>
                @if (p.apelido) { <i> "{{ p.apelido }}"</i> }
                <small>{{ anosDe(p) }}</small>
              </button></li>
            } @empty {
              <li class="vazio">{{ buscando() ? 'Buscando…' : 'Ninguém encontrado com esse nome.' }}</li>
            }
          </ul>
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; position: relative; }
    .campo input { width: 100%; }
    .escolhida { display: flex; justify-content: space-between; align-items: center; gap: 8px;
      padding: 8px 11px; border: 1px solid var(--borda); border-radius: 7px; background: var(--verde-claro); font-weight: 400; }
    small { color: var(--cinza); margin-left: 6px; }
    .lista { position: absolute; z-index: 20; left: 0; right: 0; margin: 2px 0 0; padding: 4px 0; list-style: none;
      background: #fff; border: 1px solid var(--borda); border-radius: 7px; box-shadow: 0 6px 18px rgba(0,0,0,.12);
      max-height: 280px; overflow: auto; }
    .lista button { width: 100%; text-align: left; padding: 7px 12px; background: none; border: none; font-weight: 400; }
    .lista button:hover { background: var(--verde-claro); }
    .lista .vazio { padding: 8px 12px; font-weight: 400; }
  `,
})
export class BuscaPessoaComponent {
  private api = inject(ApiService);

  readonly selecionada = model<PessoaResumo | null>(null);
  readonly placeholder = input('Digite o nome para buscar…');
  readonly desabilitado = input(false);
  /** Ids que não podem ser escolhidos (ex.: a própria pessoa). */
  readonly excluir = input<number[]>([]);
  /** Campo de navegação: avisa a escolha e volta a ficar vazio. */
  readonly limparAoEscolher = input(false);

  protected readonly termo = signal('');
  protected readonly resultados = signal<PessoaResumo[]>([]);
  protected readonly buscando = signal(false);
  protected readonly aberto = signal(false);
  private readonly digitado = new Subject<string>();
  protected readonly anosDe = anos;

  constructor() {
    this.digitado
      .pipe(
        debounceTime(250),
        switchMap((t) => {
          if (t.trim().length < 2) return of([]);
          this.buscando.set(true);
          return this.api.buscarPessoas(t).pipe(catchError(() => of([])));
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((lista) => {
        this.buscando.set(false);
        this.resultados.set(lista.filter((p) => !this.excluir().includes(p.id)));
      });
  }

  protected digitar(valor: string): void {
    this.termo.set(valor);
    this.aberto.set(true);
    this.digitado.next(valor);
  }

  protected escolher(p: PessoaResumo): void {
    this.selecionada.set(p);
    if (this.limparAoEscolher()) this.selecionada.set(null);
    this.aberto.set(false);
    this.termo.set('');
    this.resultados.set([]);
  }

  protected limpar(): void {
    this.selecionada.set(null);
  }

  protected fecharDepois(): void {
    setTimeout(() => this.aberto.set(false), 150);
  }
}
