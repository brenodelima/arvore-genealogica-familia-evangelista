import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { SessaoService } from '../core/sessao.service';
import { mensagemDeErro, textoOuNulo } from '../core/util';

/** Primeiro acesso: nome completo, data de nascimento e telefone são obrigatórios. */
@Component({
  selector: 'app-completar-cadastro',
  imports: [FormsModule],
  template: `
    <div class="painel caixa">
      <h1>Bem-vindo(a) à árvore da Família Evangelista!</h1>
      <p>Para participar, precisamos de alguns dados. Depois de enviar, o administrador confere e libera o seu acesso.</p>

      @if (pronto()) {
      <form class="form" (ngSubmit)="enviar()" #f="ngForm">
        <label><span class="obrigatorio">Nome completo</span>
          <input name="nomeCompleto" [(ngModel)]="dados.nomeCompleto" required maxlength="200" autocomplete="name" />
        </label>
        <div class="linha">
          <label><span class="obrigatorio">Data de nascimento</span>
            <input type="date" name="dataNascimento" [(ngModel)]="dados.dataNascimento" required [max]="hoje" />
          </label>
          <label><span class="obrigatorio">Telefone (com DDD)</span>
            <input type="tel" name="telefone" [ngModel]="dados.telefone" (ngModelChange)="dados.telefone = mascara($event)"
              required placeholder="(11) 98765-4321" autocomplete="tel" />
          </label>
        </div>
        <label>Como você se liga à família Evangelista?
          <span class="dica">Ex.: "Sou neto de João Evangelista e Maria Souza, filho do Pedro". Ajuda o administrador a aprovar e a te encontrar na árvore.</span>
          <textarea name="parentesco" [(ngModel)]="dados.parentescoInformado" maxlength="500"></textarea>
        </label>

        @if (erro()) { <p class="erro">{{ erro() }}</p> }
        <div class="acoes">
          <button class="btn" type="submit" [disabled]="enviando() || f.invalid">
            {{ enviando() ? 'Enviando…' : 'Enviar cadastro' }}
          </button>
        </div>
      </form>
      }
    </div>
  `,
  styles: `.caixa { max-width: 760px; margin: 24px auto; }`,
})
export class CompletarCadastroPage implements OnInit {
  private api = inject(ApiService);
  private sessao = inject(SessaoService);
  private router = inject(Router);

  protected dados = { nomeCompleto: '', dataNascimento: '', telefone: '', parentescoInformado: '' };
  protected readonly erro = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly pronto = signal(false);
  protected readonly hoje = new Date().toISOString().substring(0, 10);

  async ngOnInit(): Promise<void> {
    const u = await this.sessao.carregar();
    if (!u) return;
    this.dados = {
      nomeCompleto: u.nomeCompleto ?? '',
      dataNascimento: u.dataNascimento ?? '',
      telefone: u.telefone ?? '',
      parentescoInformado: u.parentescoInformado ?? '',
    };
    this.pronto.set(true);
  }

  /** (11) 98765-4321 enquanto digita. */
  protected mascara(valor: string): string {
    const d = (valor ?? '').replace(/\D/g, '').substring(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : '';
    if (d.length <= 6) return `(${d.substring(0, 2)}) ${d.substring(2)}`;
    if (d.length <= 10) return `(${d.substring(0, 2)}) ${d.substring(2, 6)}-${d.substring(6)}`;
    return `(${d.substring(0, 2)}) ${d.substring(2, 7)}-${d.substring(7)}`;
  }

  protected enviar(): void {
    this.erro.set(null);
    if (this.dados.nomeCompleto.trim().split(/\s+/).length < 2) {
      this.erro.set('Informe o nome completo (nome e sobrenome).');
      return;
    }
    this.enviando.set(true);
    this.api
      .completarCadastro({
        nomeCompleto: this.dados.nomeCompleto,
        dataNascimento: this.dados.dataNascimento,
        telefone: this.dados.telefone,
        parentescoInformado: textoOuNulo(this.dados.parentescoInformado),
      })
      .subscribe({
        next: (u) => {
          this.sessao.definir(u);
          this.router.navigate([u.status === 'APROVADO' ? '/' : '/aguardando']);
        },
        error: (e) => {
          this.erro.set(mensagemDeErro(e));
          this.enviando.set(false);
        },
      });
  }
}
