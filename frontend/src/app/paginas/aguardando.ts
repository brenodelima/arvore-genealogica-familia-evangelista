import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SessaoService } from '../core/sessao.service';

/** Cadastro enviado e ainda não aprovado (ou recusado). */
@Component({
  selector: 'app-aguardando',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="painel caixa">
      @if (sessao.usuario(); as u) {
        @if (u.status === 'REJEITADO') {
          <h1>Seu cadastro não foi aprovado</h1>
          @if (u.motivoRejeicao) { <p class="erro">Motivo: {{ u.motivoRejeicao }}</p> }
          <p>Se achar que houve um engano, corrija seus dados e envie novamente.</p>
          <a class="btn" routerLink="/completar-cadastro">Corrigir e reenviar</a>
        } @else {
          <h1>Cadastro enviado!</h1>
          <p>Obrigado, <b>{{ u.nomeCompleto }}</b>. O administrador da árvore vai conferir seus dados e liberar o acesso.</p>
          <ul>
            <li>Data de nascimento: {{ u.dataNascimento | date: 'dd/MM/yyyy' }}</li>
            <li>Telefone: {{ u.telefone }}</li>
            @if (u.parentescoInformado) { <li>Parentesco: {{ u.parentescoInformado }}</li> }
          </ul>
          <div class="acoes">
            <button class="btn" (click)="verificar()" [disabled]="verificando()">
              {{ verificando() ? 'Verificando…' : 'Verificar novamente' }}
            </button>
            <a class="btn secundario" routerLink="/completar-cadastro">Corrigir meus dados</a>
          </div>
          <p class="dica">Enquanto isso, você já pode <a routerLink="/arvore">ver a árvore da família</a>.</p>
        }
      }
    </div>
  `,
  styles: `.caixa { max-width: 720px; margin: 24px auto; } .dica { margin-top: 16px; color: var(--cinza); }`,
})
export class AguardandoPage implements OnInit {
  protected sessao = inject(SessaoService);
  private router = inject(Router);
  protected readonly verificando = signal(false);

  async ngOnInit(): Promise<void> {
    const u = await this.sessao.carregar(true);
    this.seguir(u?.status ?? null);
  }

  protected async verificar(): Promise<void> {
    this.verificando.set(true);
    try {
      const u = await this.sessao.carregar(true);
      this.seguir(u?.status ?? null);
    } finally {
      this.verificando.set(false);
    }
  }

  private seguir(status: string | null): void {
    if (status === 'APROVADO' || status === null) this.router.navigate(['/']);
    if (status === 'CADASTRO_INCOMPLETO') this.router.navigate(['/completar-cadastro']);
  }
}
