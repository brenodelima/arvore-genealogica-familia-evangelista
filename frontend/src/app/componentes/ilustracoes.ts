import { Component, input } from '@angular/core';

/**
 * Logo: árvore com raízes em dourado.
 * A imagem fica em public/logo-arvore.png (desenho original convertido para o degradê dourado, fundo transparente).
 */
@Component({
  selector: 'app-logo-arvore',
  template: `<img src="logo-arvore.png" [attr.width]="tamanho()" alt="Árvore da família" />`,
  styles: `
    :host { display: inline-flex; }
    img { height: auto; display: block; filter: drop-shadow(0 4px 14px rgba(201, 150, 59, .25)); }
  `,
})
export class LogoArvoreComponent {
  readonly tamanho = input(96);
}
