import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { SessaoService } from '../core/sessao.service';
import { mensagemDeErro, textoOuNulo } from '../core/util';

/** Algo que impede enviar: o campo (para marcar e levar até ele) e o aviso para a pessoa. */
type Problema = { campo: 'nome' | 'nasc' | 'telefone'; texto: string };

/** Primeiro acesso: nome completo, data de nascimento e telefone são obrigatórios. */
@Component({
  selector: 'app-completar-cadastro',
  imports: [FormsModule],
  template: `
    <div class="painel caixa">
      <h1>Bem-vindo(a) à árvore da Família Evangelista!</h1>
      <p>Para participar, precisamos de alguns dados. Depois de enviar, o administrador confere e libera o seu acesso.</p>

      @if (pronto()) {
      <form class="form" (ngSubmit)="enviar()">
        <label [class.campo-invalido]="falta('nome')"><span class="obrigatorio">Nome completo</span>
          <input id="campo-nome" name="nomeCompleto" [(ngModel)]="dados.nomeCompleto" maxlength="200" autocomplete="name" />
          @if (falta('nome')) { <span class="msg-campo">{{ textoDe('nome') }}</span> }
        </label>
        <div class="linha">
          <label [class.campo-invalido]="falta('nasc')"><span class="obrigatorio">Data de nascimento</span>
            <input id="campo-nasc" type="date" name="dataNascimento" [(ngModel)]="dados.dataNascimento" [max]="hoje" />
            @if (falta('nasc')) { <span class="msg-campo">{{ textoDe('nasc') }}</span> }
          </label>
          <label [class.campo-invalido]="falta('telefone')"><span class="obrigatorio">Telefone (com DDD)</span>
            <input id="campo-telefone" type="tel" name="telefone" [ngModel]="dados.telefone" (ngModelChange)="dados.telefone = mascara($event)"
              placeholder="(11) 98765-4321" autocomplete="tel" />
            @if (falta('telefone')) { <span class="msg-campo">{{ textoDe('telefone') }}</span> }
          </label>
        </div>
        <label>Como você se liga à família Evangelista?
          <span class="dica">Ex.: "Sou neto de João Evangelista e Maria Souza, filho do Pedro". Ajuda o administrador a aprovar e a te encontrar na árvore.</span>
          <textarea name="parentesco" [(ngModel)]="dados.parentescoInformado" maxlength="500"></textarea>
        </label>

        @if (tentou() && problemas().length) {
          <div class="erro aviso-campos" role="alert">
            <b>{{ problemas().length === 1 ? 'Falta corrigir uma informação antes de enviar:' : 'Faltam ' + problemas().length + ' informações antes de enviar:' }}</b>
            <ul>
              @for (p of problemas(); track p.campo) {
                <li><button type="button" class="btn-link" (click)="irPara(p.campo)">{{ p.texto }}</button></li>
              }
            </ul>
          </div>
        }
        @if (erro()) { <p class="erro">{{ erro() }}</p> }
        <div class="acoes">
          <button class="btn" type="submit" [disabled]="enviando()">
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
  /** Já clicou em enviar: a partir daí os campos com problema ficam marcados e o aviso aparece. */
  protected readonly tentou = signal(false);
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

  /** O que impede enviar, na ordem em que aparece na tela. */
  protected problemas(): Problema[] {
    const lista: Problema[] = [];
    const d = this.dados;
    const nome = d.nomeCompleto.trim();
    if (!nome) {
      lista.push({ campo: 'nome', texto: 'Informe o seu nome completo.' });
    } else if (nome.split(/\s+/).length < 2) {
      lista.push({ campo: 'nome', texto: 'Informe o nome completo, com nome e sobrenome.' });
    }
    if (!d.dataNascimento) {
      lista.push({ campo: 'nasc', texto: 'Informe a sua data de nascimento.' });
    } else if (d.dataNascimento > this.hoje) {
      lista.push({ campo: 'nasc', texto: 'A data de nascimento não pode ser depois de hoje.' });
    }
    const digitos = d.telefone.replace(/\D/g, '').length;
    if (!digitos) {
      lista.push({ campo: 'telefone', texto: 'Informe o seu telefone com DDD.' });
    } else if (digitos < 10) {
      lista.push({ campo: 'telefone', texto: 'O telefone está incompleto: informe o DDD e o número.' });
    }
    return lista;
  }

  protected falta(campo: Problema['campo']): boolean {
    return this.tentou() && this.problemas().some((p) => p.campo === campo);
  }

  protected textoDe(campo: Problema['campo']): string {
    return this.problemas().find((p) => p.campo === campo)?.texto ?? '';
  }

  /** Leva até o campo com problema (pelo aviso ou ao tentar enviar). */
  protected irPara(campo: Problema['campo']): void {
    const el = document.getElementById(`campo-${campo}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
  }

  protected enviar(): void {
    this.erro.set(null);
    this.tentou.set(true);
    const problemas = this.problemas();
    if (problemas.length) {
      setTimeout(() => this.irPara(problemas[0].campo));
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
