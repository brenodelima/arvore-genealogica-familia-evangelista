import { Component } from '@angular/core';

/** O que o site registra de quem visita. Ao mudar o registro de acessos, atualizar este texto. */
@Component({
  selector: 'app-privacidade',
  template: `
    <div class="titulo-pagina"><h1>Privacidade</h1></div>
    <div class="painel texto">
      <h3>O que registramos</h3>
      <p>Quando você visita o site da Família Evangelista, registramos:</p>
      <ul>
        <li>a data, a hora e quantas telas foram abertas;</li>
        <li>o tipo de aparelho, o sistema e o navegador;</li>
        <li>o endereço IP e a cidade aproximada que ele indica, que em geral é a do provedor de internet;</li>
        <li>um código aleatório, guardado no seu navegador, que serve só para contar aparelhos diferentes.</li>
      </ul>
      <p>Se você entrar com a sua conta, a visita fica ligada ao seu nome.</p>

      <h3>Para que usamos</h3>
      <p>Só para saber como o site é usado e para protegê-lo. Apenas os administradores veem esses dados, e eles não são
        vendidos nem compartilhados.</p>

      <h3>Dúvidas ou pedidos</h3>
      <p>Para saber o que está registrado sobre você, ou pedir que seja apagado, fale com o administrador do site.</p>
    </div>
  `,
  styles: `
    .texto { max-width: 760px; line-height: 1.6; }
    .texto h3:first-child { margin-top: 0; }
    .texto ul { padding-left: 20px; }
    .texto p:last-child { margin-bottom: 0; }
  `,
})
export class PrivacidadePage {}
