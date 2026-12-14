import { Component, computed, input } from '@angular/core';

/** Painel que abre e fecha ao clicar no título. O navegador lembra dos que foram fechados (pela chave). */
@Component({
  selector: 'app-secao',
  template: `
    <details class="painel" [open]="abertaNoInicio()" (toggle)="lembrar($event)">
      <summary><h3>{{ titulo() }}</h3></summary>
      <div class="conteudo"><ng-content /></div>
    </details>
  `,
  styles: `
    :host { display: block; margin-bottom: 18px; }
    .painel { padding: 0; }
    summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 22px; cursor: pointer; list-style: none; border-radius: var(--raio); }
    summary::-webkit-details-marker { display: none; }
    summary:hover { background: #fcfaf5; }
    summary:focus-visible { outline: 2px solid var(--ouro); outline-offset: -2px; }
    summary::after {
      content: ''; flex-shrink: 0; width: 8px; height: 8px; margin-right: 4px;
      border-right: 2px solid var(--cinza); border-bottom: 2px solid var(--cinza); transform: rotate(45deg); transition: transform .15s;
    }
    details[open] > summary::after { transform: rotate(225deg); }
    h3 { margin: 0; }
    .conteudo { padding: 2px 22px 22px; }
    @media (max-width: 560px) { summary { padding: 14px 16px; } .conteudo { padding: 2px 16px 16px; } }
  `,
})
export class SecaoComponent {
  readonly titulo = input.required<string>();
  readonly chave = input.required<string>();

  protected readonly abertaNoInicio = computed(() => {
    try {
      return localStorage.getItem(this.nomeGuardado()) !== 'fechada';
    } catch {
      return true;
    }
  });

  protected lembrar(evento: Event): void {
    try {
      if ((evento.target as HTMLDetailsElement).open) localStorage.removeItem(this.nomeGuardado());
      else localStorage.setItem(this.nomeGuardado(), 'fechada');
    } catch {
      // navegador sem armazenamento: só não lembra na próxima vez
    }
  }

  private nomeGuardado(): string {
    return `arvore.secao.${this.chave()}`;
  }
}
