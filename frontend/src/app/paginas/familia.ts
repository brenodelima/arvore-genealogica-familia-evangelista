import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FotoComponent } from '../componentes/foto';
import { IconeComponent } from '../componentes/icone';
import { ApiService } from '../core/api.service';
import { SessaoService } from '../core/sessao.service';
import { PessoaResumo } from '../core/models';
import { anos, iniciais, mensagemDeErro, primeiroApelido, textoIdade } from '../core/util';

type Filtro = 'todos' | 'vivos' | 'falecidos';

/** Todos os familiares cadastrados, em cartões, com busca por nome. */
@Component({
  selector: 'app-familia',
  imports: [RouterLink, FotoComponent, IconeComponent],
  template: `
    <div class="titulo-pagina">
      <div>
        <h1>Família</h1>
        <p>{{ pessoas().length }} familiares cadastrados</p>
      </div>
      @if (sessao.podeEditar()) {
        <a class="btn" routerLink="/nova-pessoa"><app-icone nome="adicionar" [tamanho]="18" /> Adicionar familiar</a>
      }
    </div>

    <div class="filtros">
      <div class="busca">
        <app-icone nome="busca" [tamanho]="18" class="lupa" />
        <input type="search" placeholder="Filtrar pelo nome ou apelido…" [value]="termo()" (input)="termo.set($any($event.target).value)" />
      </div>
      <div class="abas">
        @for (f of filtros; track f.valor) {
          <button [class.ativa]="filtro() === f.valor" (click)="filtro.set(f.valor)">{{ f.rotulo }}</button>
        }
      </div>
    </div>

    @if (erro()) {
      <p class="erro">{{ erro() }}</p>
    } @else if (carregando()) {
      <p class="vazio">Carregando…</p>
    } @else {
      <div class="grade">
        @for (p of visiveis(); track p.id) {
          <a class="pessoa" [routerLink]="['/pessoa', p.id]" [class.falecido]="p.falecido">
            <app-foto class="foto" [fotoId]="p.fotoId" [iniciais]="iniciais(p)" [alt]="p.nomeCompleto" />
            @if (primeiroApelido(p.apelido); as a) {
              <b>{{ a }}</b>
              <i>{{ p.nomeCompleto }}</i>
            } @else {
              <b>{{ p.nomeCompleto }}</b>
            }
            <small>{{ anos(p) || 'datas não informadas' }}</small>
            @if (textoIdade(p); as i) { <small class="idade">{{ i }}</small> }
          </a>
        } @empty {
          <p class="vazio">Ninguém encontrado.</p>
        }
      </div>
    }
  `,
  styles: `
    .filtros { display: flex; gap: 16px; flex-wrap: wrap; align-items: center; margin-bottom: 22px; }
    .busca { position: relative; flex: 1; min-width: 240px; max-width: 460px; }
    .busca .lupa { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: #9aa1ad; pointer-events: none; }
    .busca input { width: 100%; padding-left: 42px; border-radius: 999px; }
    .abas { display: flex; gap: 4px; padding: 4px; background: #fff; border: 1px solid var(--borda); border-radius: 999px; }
    .abas button { border: none; background: none; padding: 7px 16px; border-radius: 999px; color: var(--cinza); font-weight: 600; font-size: .86rem; }
    .abas button.ativa { background: var(--marinho); color: #fff; }
    .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 18px; }
    .pessoa {
      display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; padding: 22px 14px 18px;
      background: #fff; border: 1px solid var(--borda); border-radius: 18px; box-shadow: var(--sombra);
      text-decoration: none; color: var(--texto); transition: transform .15s, box-shadow .15s;
    }
    .pessoa:hover { transform: translateY(-3px); box-shadow: var(--sombra-forte); }
    .foto {
      width: 84px; height: 84px; border-radius: 50%; margin-bottom: 8px; font-size: 1.15rem; border: 3px solid #fff;
      box-shadow: 0 0 0 2px var(--ouro-claro), 0 4px 12px rgba(19,35,63,.12);
    }
    .falecido .foto { filter: grayscale(.6); }
    b { font-size: .92rem; line-height: 1.25; }
    i { font-size: .78rem; color: var(--cinza); font-style: normal; line-height: 1.25; }
    small { font-size: .78rem; color: #a87a2c; font-weight: 600; }
    small.idade { color: var(--cinza); font-weight: 500; margin-top: -2px; }
  `,
})
export class FamiliaPage {
  private api = inject(ApiService);
  protected sessao = inject(SessaoService);

  protected readonly pessoas = signal<PessoaResumo[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly termo = signal('');
  protected readonly filtro = signal<Filtro>('todos');
  protected readonly filtros: { valor: Filtro; rotulo: string }[] = [
    { valor: 'todos', rotulo: 'Todos' },
    { valor: 'vivos', rotulo: 'Vivos' },
    { valor: 'falecidos', rotulo: 'In memoriam' },
  ];
  protected readonly iniciais = iniciais;
  protected readonly primeiroApelido = primeiroApelido;
  protected readonly anos = anos;
  protected readonly textoIdade = textoIdade;

  protected readonly visiveis = computed(() => {
    const t = normalizar(this.termo());
    const f = this.filtro();
    return this.pessoas().filter(
      (p) =>
        (f === 'todos' || (f === 'falecidos') === p.falecido) &&
        (!t || normalizar(p.nomeCompleto).includes(t) || normalizar(p.apelido ?? '').includes(t)),
    );
  });

  constructor() {
    this.api.todasPessoas().subscribe({
      next: (lista) => {
        this.pessoas.set(lista);
        this.carregando.set(false);
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
