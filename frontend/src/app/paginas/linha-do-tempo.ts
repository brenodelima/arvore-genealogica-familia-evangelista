import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconeComponent } from '../componentes/icone';
import { ApiService } from '../core/api.service';
import { EventoLinhaDoTempo, TipoEvento } from '../core/models';
import { dataBR, mensagemDeErro } from '../core/util';

interface Decada {
  rotulo: string;
  eventos: EventoLinhaDoTempo[];
}

/** Nascimentos, uniões e falecimentos da família, agrupados por década. */
@Component({
  selector: 'app-linha-do-tempo',
  imports: [RouterLink, IconeComponent],
  template: `
    <div class="titulo-pagina">
      <div>
        <h1>Linha do Tempo</h1>
        <p>Nascimentos, uniões e despedidas que contam a nossa história.</p>
      </div>
      <div class="abas">
        <button [class.ativa]="ordem() === 'antigos'" (click)="ordem.set('antigos')">Mais antigos primeiro</button>
        <button [class.ativa]="ordem() === 'recentes'" (click)="ordem.set('recentes')">Mais recentes primeiro</button>
      </div>
    </div>

    @if (erro()) {
      <p class="erro">{{ erro() }}</p>
    } @else if (carregando()) {
      <p class="vazio">Carregando…</p>
    } @else {
      @for (d of decadas(); track d.rotulo) {
        <section class="decada">
          <h2>{{ d.rotulo }}</h2>
          <ol>
            @for (e of d.eventos; track $index) {
              <li [class]="e.tipo">
                <span class="marca"><app-icone [nome]="icone(e.tipo)" [tamanho]="15" [preenchido]="e.tipo === 'UNIAO'" /></span>
                <div class="evento">
                  <time>{{ dataBR(e.data) }}</time>
                  @if (e.pessoaId) {
                    <a [routerLink]="['/pessoa', e.pessoaId]">{{ e.titulo }}</a>
                  } @else {
                    <span>{{ e.titulo }}</span>
                  }
                </div>
              </li>
            }
          </ol>
        </section>
      } @empty {
        <div class="painel">
          <p class="vazio">Nenhum evento com data ainda. Informe datas de nascimento, falecimento e início dos relacionamentos para montar a linha do tempo.</p>
        </div>
      }
    }
  `,
  styles: `
    .abas { display: flex; gap: 4px; padding: 4px; background: #fff; border: 1px solid var(--borda); border-radius: 999px; }
    .abas button { border: none; background: none; padding: 7px 16px; border-radius: 999px; color: var(--cinza); font-weight: 600; font-size: .86rem; }
    .abas button.ativa { background: var(--marinho); color: #fff; }
    .decada { max-width: 820px; }
    .decada h2 { display: inline-block; margin: 8px 0 14px; padding: 4px 16px; border-radius: 999px; background: var(--ouro-suave); color: #8d6420; font-size: 1rem; }
    ol { list-style: none; margin: 0 0 18px; padding: 0 0 0 6px; }
    li { position: relative; display: flex; gap: 16px; padding-bottom: 14px; }
    li::before { content: ''; position: absolute; left: 15px; top: 32px; bottom: 0; width: 2px; background: #efe3c6; }
    li:last-child::before { display: none; }
    .marca {
      position: relative; z-index: 1; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      width: 32px; height: 32px; border-radius: 50%; background: var(--ouro-gradiente); color: var(--marinho);
      box-shadow: 0 0 0 4px var(--creme);
    }
    .FALECIMENTO .marca { background: #e5e1d8; color: #4b5563; }
    .UNIAO .marca { background: var(--marinho); color: var(--ouro-claro); }
    .evento {
      flex: 1; display: flex; flex-direction: column; gap: 2px; padding: 12px 16px; background: #fff;
      border: 1px solid var(--borda); border-radius: 14px; box-shadow: var(--sombra);
    }
    time { font-size: .78rem; font-weight: 700; color: #a87a2c; }
    .evento a, .evento span { color: var(--texto); text-decoration: none; font-weight: 500; }
    .evento a:hover { text-decoration: underline; }
  `,
})
export class LinhaDoTempoPage {
  private api = inject(ApiService);

  protected readonly ordem = signal<'antigos' | 'recentes'>('antigos');
  protected readonly eventos = signal<EventoLinhaDoTempo[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly dataBR = dataBR;

  protected readonly decadas = computed<Decada[]>(() => {
    const grupos: Decada[] = [];
    for (const e of this.eventos()) {
      const rotulo = `Década de ${Math.floor(+e.data.substring(0, 4) / 10) * 10}`;
      const ultimo = grupos[grupos.length - 1];
      if (ultimo?.rotulo === rotulo) ultimo.eventos.push(e);
      else grupos.push({ rotulo, eventos: [e] });
    }
    return grupos;
  });

  constructor() {
    effect(() => {
      const ordem = this.ordem();
      this.carregando.set(true);
      this.api.linhaDoTempo(ordem).subscribe({
        next: (lista) => {
          this.eventos.set(lista);
          this.carregando.set(false);
        },
        error: (e) => {
          this.erro.set(mensagemDeErro(e));
          this.carregando.set(false);
        },
      });
    });
  }

  protected icone(tipo: TipoEvento): string {
    return { NASCIMENTO: 'estrela', FALECIMENTO: 'linha', UNIAO: 'coracao' }[tipo];
  }
}
