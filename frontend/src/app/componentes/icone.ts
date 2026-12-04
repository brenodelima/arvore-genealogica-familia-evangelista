import { Component, computed, input } from '@angular/core';

/** Círculo como caminho SVG (para os ícones serem só listas de "d"). */
function c(cx: number, cy: number, r: number): string {
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
}

/** Ícones de traço fino (24x24), no estilo dos ícones do layout. */
const ICONES: Record<string, string[]> = {
  inicio: ['M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z'],
  arvore: [c(12, 8.5, 5.5), c(7, 11, 3.2), c(17, 11, 3.2), 'M12 22v-8', 'M12 16.5l-3-2.5', 'M12 15l3-2.5', 'M9 22h6'],
  familia: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', c(9, 7, 4), 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
  adicionar: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', c(9, 7, 4), 'M19 8v6', 'M22 11h-6'],
  linha: [c(12, 12, 9.5), 'M12 6.5V12l3.5 2'],
  memorias: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', c(9, 9, 2), 'm21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21'],
  solicitacoes: [
    'M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z',
    'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2',
    'M12 11h4', 'M12 16h4', 'M8 11h.01', 'M8 16h.01',
  ],
  admin: [
    'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
    'm9 12 2 2 4-4',
  ],
  busca: [c(11, 11, 7.5), 'm21 21-4.3-4.3'],
  sino: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
  seta: ['M5 12h14', 'm12 5 7 7-7 7'],
  esquerda: ['m15 18-6-6 6-6'],
  direita: ['m9 18 6-6-6-6'],
  baixo: ['m6 9 6 6 6-6'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  fechar: ['M18 6 6 18', 'm6 6 12 12'],
  sair: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'm16 17 5-5-5-5', 'M21 12H9'],
  conta: ['M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2', c(12, 7, 4)],
  expandir: ['M8 3H5a2 2 0 0 0-2 2v3', 'M21 8V5a2 2 0 0 0-2-2h-3', 'M3 16v3a2 2 0 0 0 2 2h3', 'M16 21h3a2 2 0 0 0 2-2v-3'],
  camera: ['M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z', c(12, 13, 3)],
  estrela: ['M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z'],
  coracao: ['M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z'],
  mais: ['M5 12h14', 'M12 5v14'],
  menos: ['M5 12h14'],
  video: ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'm10 9 5 3-5 3z'],
  entrar: ['M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4', 'M10 17l5-5-5-5', 'M15 12H3'],
  parentesco: [c(6, 6.5, 3), c(18, 6.5, 3), 'M6 9.5v2a3.5 3.5 0 0 0 3.5 3.5h5a3.5 3.5 0 0 0 3.5-3.5v-2', 'M12 15v6', 'M9 21h6'],
};

@Component({
  selector: 'app-icone',
  template: `
    <svg viewBox="0 0 24 24" [attr.width]="tamanho()" [attr.height]="tamanho()" aria-hidden="true"
      [attr.fill]="preenchido() ? 'currentColor' : 'none'" stroke="currentColor"
      [attr.stroke-width]="espessura()" stroke-linecap="round" stroke-linejoin="round">
      @for (d of caminhos(); track $index) { <path [attr.d]="d" /> }
    </svg>
  `,
  styles: `:host { display: inline-flex; flex-shrink: 0; } svg { display: block; }`,
})
export class IconeComponent {
  readonly nome = input.required<string>();
  readonly tamanho = input(20);
  readonly espessura = input(1.8);
  readonly preenchido = input(false);
  protected readonly caminhos = computed(() => ICONES[this.nome()] ?? []);
}
