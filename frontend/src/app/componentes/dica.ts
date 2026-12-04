import { Directive, ElementRef, OnDestroy, inject, input } from '@angular/core';

/**
 * Balãozinho com um texto (ex.: o nome completo) ao passar o mouse, na hora, sem o atraso do "title" do navegador.
 * Fica preso ao corpo da página, então não é cortado pelas bordas da árvore quando ela rola.
 */
@Directive({
  selector: '[appDica]',
  host: {
    '(mouseenter)': 'mostrar()',
    '(mouseleave)': 'esconder()',
    '(focus)': 'mostrar()',
    '(blur)': 'esconder()',
    '(click)': 'esconder()',
  },
})
export class DicaDirective implements OnDestroy {
  readonly appDica = input<string | null | undefined>('');

  private elemento = inject(ElementRef<HTMLElement>);
  private balao: HTMLDivElement | null = null;
  private readonly aoRolar = () => this.esconder();

  protected mostrar(): void {
    const texto = this.appDica();
    if (!texto || this.balao) return;
    const balao = document.createElement('div');
    balao.className = 'dica-flutuante';
    balao.setAttribute('role', 'tooltip');
    balao.textContent = texto;
    document.body.appendChild(balao);
    this.balao = balao;

    const caixa = (this.elemento.nativeElement as HTMLElement).getBoundingClientRect();
    const largura = balao.offsetWidth;
    const altura = balao.offsetHeight;
    const esquerda = Math.min(Math.max(8, caixa.left + caixa.width / 2 - largura / 2), window.innerWidth - largura - 8);
    // Acima do cartão; se não couber, abaixo
    const acima = caixa.top - altura - 8;
    balao.style.left = `${esquerda}px`;
    balao.style.top = `${acima >= 8 ? acima : caixa.bottom + 8}px`;
    window.addEventListener('scroll', this.aoRolar, true);
  }

  protected esconder(): void {
    this.balao?.remove();
    this.balao = null;
    window.removeEventListener('scroll', this.aoRolar, true);
  }

  ngOnDestroy(): void {
    this.esconder();
  }
}

/** "Nome Completo", ou "Nome Completo (Apelido)" quando a pessoa é conhecida por um apelido. */
export function nomeParaDica(p: { nomeCompleto: string; apelido: string | null }): string {
  return p.apelido ? `${p.nomeCompleto} ("${p.apelido}")` : p.nomeCompleto;
}
