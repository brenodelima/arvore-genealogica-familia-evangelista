import { Component, computed, input, output } from '@angular/core';
import { PessoaResumo } from '../core/models';
import { iniciais, primeiroApelido } from '../core/util';
import { DicaDirective, nomeParaDica } from './dica';
import { FotoComponent } from './foto';

/** Cartão de uma pessoa na árvore: foto e nome (datas só na página da pessoa). Cor da borda indica o sexo. */
@Component({
  selector: 'app-cartao-pessoa',
  imports: [FotoComponent, DicaDirective],
  template: `
    @let p = pessoa();
    <button type="button" class="cartao" [class.destaque]="destaque()" [class.pequeno]="pequeno()"
      [class.m]="p.sexo === 'MASCULINO'" [class.f]="p.sexo === 'FEMININO'" [class.falecido]="p.falecido"
      (click)="selecionar.emit(p)" [appDica]="nomeCompleto()" [attr.aria-label]="'Ver ' + p.nomeCompleto + ' na árvore'">
      <app-foto class="foto" [fotoId]="p.fotoId" [iniciais]="iniciaisP()" [alt]="p.nomeCompleto" />
      <span class="texto">
        <!-- O apelido vem primeiro: os mais antigos eram conhecidos por ele -->
        @if (apelido(); as a) {
          <span class="nome">{{ a }}</span>
          <span class="completo">{{ p.nomeCompleto }}</span>
        } @else {
          <span class="nome">{{ p.nomeCompleto }}</span>
        }
        @if (p.falecido) { <span class="anos" title="Falecido(a)">✝</span> }
      </span>
    </button>
  `,
  styles: `
    :host { display: inline-block; }
    .cartao {
      position: relative; display: flex; align-items: center; gap: 11px; width: 214px; padding: 9px 12px 9px 10px; text-align: left;
      background: #fff; border: 1px solid var(--borda); border-radius: 14px; color: var(--texto);
      box-shadow: 0 2px 8px rgba(19,35,63,.06); transition: transform .15s, box-shadow .15s;
    }
    .cartao::after { content: ''; position: absolute; left: 0; top: 12px; bottom: 12px; width: 3px; border-radius: 0 3px 3px 0; background: #c9ccd3; }
    .cartao:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(19,35,63,.12); }
    .cartao.m::after { background: var(--azul); }
    .cartao.f::after { background: var(--rosa); }
    .cartao.falecido { background: #faf8f4; }
    .cartao.falecido .foto { filter: grayscale(.6); }
    .cartao.destaque {
      width: 260px; padding: 12px 14px; border: 2px solid transparent;
      background: linear-gradient(#fff, #fff) padding-box, var(--ouro-gradiente) border-box;
      box-shadow: 0 10px 26px rgba(201,150,59,.25);
    }
    .cartao.pequeno { width: 186px; padding: 7px 10px 7px 9px; }
    .foto { width: 46px; height: 46px; border-radius: 50%; flex-shrink: 0; border: 2px solid #fff; box-shadow: 0 0 0 1.5px var(--ouro-claro); }
    .destaque .foto { width: 60px; height: 60px; box-shadow: 0 0 0 2px var(--ouro); }
    .pequeno .foto { width: 38px; height: 38px; font-size: .85em; }
    .texto { display: flex; flex-direction: column; min-width: 0; }
    .nome { font-weight: 600; font-size: .9rem; line-height: 1.2; }
    .destaque .nome { font-family: var(--serifa); font-size: 1.02rem; }
    .pequeno .nome { font-size: .82rem; }
    .completo { font-size: .74rem; color: var(--cinza); line-height: 1.25; margin-top: 1px; }
    .pequeno .completo { font-size: .7rem; }
    .anos { font-size: .76rem; color: #a87a2c; font-weight: 600; }
  `,
})
export class CartaoPessoaComponent {
  readonly pessoa = input.required<PessoaResumo>();
  readonly destaque = input(false);
  readonly pequeno = input(false);
  readonly selecionar = output<PessoaResumo>();

  protected readonly iniciaisP = computed(() => iniciais(this.pessoa()));
  protected readonly apelido = computed(() => primeiroApelido(this.pessoa().apelido));
  protected readonly nomeCompleto = computed(() => nomeParaDica(this.pessoa()));
}
