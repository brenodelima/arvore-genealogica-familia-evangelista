import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DadosSolicitacaoComponent } from '../componentes/dados-solicitacao';
import { ApiService } from '../core/api.service';
import { Solicitacao } from '../core/models';
import { mensagemDeErro, rotuloStatusSolicitacao, rotuloTipoSolicitacao } from '../core/util';

@Component({
  selector: 'app-minhas-solicitacoes',
  imports: [DatePipe, RouterLink, DadosSolicitacaoComponent],
  template: `
    <h1>Minhas solicitações</h1>
    <p>Tudo o que você enviou para a árvore e a situação de cada pedido.</p>
    @if (erro()) { <p class="erro">{{ erro() }}</p> }
    @for (s of lista(); track s.id) {
      <div class="painel">
        <div class="topo">
          <span class="chip">{{ rotuloTipo(s.tipo) }}</span>
          <b>{{ s.resumo }}</b>
          <span class="chip" [class.pendente]="s.status === 'PENDENTE'" [class.aprovada]="s.status === 'APROVADA'"
            [class.rejeitada]="s.status === 'REJEITADA'">{{ rotuloStatus(s.status) }}</span>
          <small>{{ s.criadoEm | date: 'dd/MM/yyyy HH:mm' }}</small>
        </div>
        <app-dados-solicitacao [solicitacao]="s" />
        @if (s.observacao) { <p><small>Sua observação:</small> {{ s.observacao }}</p> }
        @if (s.resposta) { <p class="info">Resposta do administrador: {{ s.resposta }}</p> }
        @if (s.status === 'APROVADA' && (s.pessoaCriadaId || s.pessoaReferencia)) {
          <a [routerLink]="['/pessoa', s.pessoaCriadaId ?? s.pessoaReferencia?.id]">Ver na árvore</a>
        }
      </div>
    } @empty {
      @if (carregado()) { <p class="vazio">Você ainda não enviou nenhuma solicitação.</p> }
    }
  `,
  styles: `
    .topo { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 8px; }
    .topo small { color: var(--cinza); margin-left: auto; }
  `,
})
export class MinhasSolicitacoesPage implements OnInit {
  private api = inject(ApiService);
  protected readonly lista = signal<Solicitacao[]>([]);
  protected readonly carregado = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly rotuloTipo = rotuloTipoSolicitacao;
  protected readonly rotuloStatus = rotuloStatusSolicitacao;

  ngOnInit(): void {
    this.api.minhasSolicitacoes().subscribe({
      next: (l) => {
        this.lista.set(l);
        this.carregado.set(true);
      },
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }
}
