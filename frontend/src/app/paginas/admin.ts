import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AcessosComponent } from '../componentes/acessos';
import { BuscaPessoaComponent } from '../componentes/busca-pessoa';
import { DadosSolicitacaoComponent } from '../componentes/dados-solicitacao';
import { CacheFotos, FotoComponent } from '../componentes/foto';
import { ApiService } from '../core/api.service';
import { Foto, PessoaResumo, Solicitacao, Usuario } from '../core/models';
import { SessaoService } from '../core/sessao.service';
import { mensagemDeErro, rotuloStatusSolicitacao, rotuloTipoSolicitacao } from '../core/util';

type Aba = 'cadastros' | 'solicitacoes' | 'fotos' | 'usuarios' | 'acessos';

/** Painel do administrador: aprova novos usuários, solicitações e fotos, e mostra os acessos ao site. */
@Component({
  selector: 'app-admin',
  imports: [DatePipe, FormsModule, RouterLink, AcessosComponent, BuscaPessoaComponent, DadosSolicitacaoComponent, FotoComponent],
  template: `
    <h1>Administração</h1>
    <div class="abas">
      <button [class.ativa]="aba() === 'cadastros'" (click)="abrir('cadastros')">
        Novos cadastros @if (sessao.pendencias()?.usuarios) { <span class="selo">{{ sessao.pendencias()?.usuarios }}</span> }
      </button>
      <button [class.ativa]="aba() === 'solicitacoes'" (click)="abrir('solicitacoes')">
        Solicitações @if (sessao.pendencias()?.solicitacoes) { <span class="selo">{{ sessao.pendencias()?.solicitacoes }}</span> }
      </button>
      <button [class.ativa]="aba() === 'fotos'" (click)="abrir('fotos')">
        Fotos @if (sessao.pendencias()?.fotos) { <span class="selo">{{ sessao.pendencias()?.fotos }}</span> }
      </button>
      <button [class.ativa]="aba() === 'usuarios'" (click)="abrir('usuarios')">Todos os usuários</button>
      <button [class.ativa]="aba() === 'acessos'" (click)="abrir('acessos')">Acessos</button>
    </div>

    @if (erro()) { <p class="erro">{{ erro() }}</p> }
    @if (mensagem()) { <p class="sucesso">{{ mensagem() }}</p> }

    @switch (aba()) {
      @case ('cadastros') {
        @for (u of cadastros(); track u.id) {
          <div class="painel">
            <h3>{{ u.nomeCompleto }}</h3>
            <dl>
              <dt>E-mail</dt><dd>{{ u.email }}</dd>
              <dt>Nascimento</dt><dd>{{ u.dataNascimento | date: 'dd/MM/yyyy' }}</dd>
              <dt>Telefone</dt><dd>{{ u.telefone }}</dd>
              <dt>Parentesco</dt><dd>{{ u.parentescoInformado || '—' }}</dd>
              <dt>Cadastro em</dt><dd>{{ u.criadoEm | date: 'dd/MM/yyyy HH:mm' }}</dd>
            </dl>
            <div class="form">
              <label>Quem é essa pessoa na árvore? <span class="dica">Opcional — dá para definir depois.</span>
                <app-busca-pessoa [(selecionada)]="pessoaDoUsuario[u.id]" />
              </label>
              <label>Motivo, se for recusar
                <input [(ngModel)]="motivo[u.id]" maxlength="500" />
              </label>
              <div class="acoes">
                <button class="btn" (click)="aprovarUsuario(u)">Aprovar acesso</button>
                <button class="btn perigo" (click)="rejeitarUsuario(u)">Recusar</button>
              </div>
            </div>
          </div>
        } @empty { <p class="vazio">Nenhum cadastro aguardando aprovação.</p> }
      }

      @case ('solicitacoes') {
        <label class="check filtro"><input type="checkbox" [ngModel]="mostrarTodas()" (ngModelChange)="mostrarTodas.set($event); carregar()" />
          Mostrar também as já analisadas</label>
        @for (s of solicitacoes(); track s.id) {
          <div class="painel">
            <div class="topo">
              <span class="chip">{{ rotuloTipo(s.tipo) }}</span>
              <b>{{ s.resumo }}</b>
              @if (s.status !== 'PENDENTE') {
                <span class="chip" [class.aprovada]="s.status === 'APROVADA'" [class.rejeitada]="s.status === 'REJEITADA'">{{ rotuloStatus(s.status) }}</span>
              }
            </div>
            <p class="autor">Enviado por <b>{{ s.autorNome }}</b> ({{ s.autorEmail }}) em {{ s.criadoEm | date: 'dd/MM/yyyy HH:mm' }}
              @if (s.pessoaReferencia) { · a partir de <a [routerLink]="['/pessoa', s.pessoaReferencia.id]">{{ s.pessoaReferencia.nomeCompleto }}</a> }
            </p>
            <app-dados-solicitacao [solicitacao]="s" />
            @if (s.observacao) { <p class="info">Observação: {{ s.observacao }}</p> }
            @if (s.status === 'PENDENTE') {
              <div class="form">
                <label>Resposta para quem enviou <span class="dica">Opcional (obrigatório explicar se recusar)</span>
                  <input [(ngModel)]="resposta[s.id]" maxlength="2000" />
                </label>
                <div class="acoes">
                  <button class="btn" (click)="aprovarSolicitacao(s)">Aprovar e aplicar na árvore</button>
                  <button class="btn perigo" (click)="rejeitarSolicitacao(s)">Recusar</button>
                </div>
              </div>
            } @else if (s.resposta) {
              <p><small>Resposta:</small> {{ s.resposta }} <small>— {{ s.analisadoPor }}</small></p>
            }
          </div>
        } @empty { <p class="vazio">Nenhuma solicitação pendente.</p> }
      }

      @case ('fotos') {
        <div class="fotos">
          @for (f of fotos(); track f.id) {
            <div class="painel foto-card">
              <app-foto class="foto" [fotoId]="f.id" [alt]="f.pessoaNome" />
              <a [routerLink]="['/pessoa', f.pessoaId]"><b>{{ f.pessoaNome }}</b></a>
              @if (f.legenda) { <small>{{ f.legenda }}</small> }
              <small>Enviada por {{ f.enviadaPor }} em {{ f.criadoEm | date: 'dd/MM/yyyy' }}</small>
              <div class="acoes">
                <button class="btn pequeno" (click)="aprovarFoto(f)">Aprovar</button>
                <button class="btn perigo pequeno" (click)="excluirFoto(f)">Recusar</button>
              </div>
            </div>
          } @empty { <p class="vazio">Nenhuma foto aguardando aprovação.</p> }
        </div>
      }

      @case ('acessos') { <app-acessos /> }

      @case ('usuarios') {
        <div class="painel tabela-rolagem">
          <table class="tabela">
            <thead><tr><th>Nome</th><th>E-mail</th><th>Telefone</th><th>Situação</th><th>É na árvore</th></tr></thead>
            <tbody>
              @for (u of usuarios(); track u.id) {
                <tr>
                  <td>{{ u.nomeCompleto || '—' }} @if (u.admin) { <span class="chip aprovada">admin</span> }</td>
                  <td>{{ u.email }}</td>
                  <td>{{ u.telefone }}</td>
                  <td>{{ rotuloStatusUsuario[u.status] }}</td>
                  <td class="vinculo">
                    <app-busca-pessoa [selecionada]="resumoDe(u)" (selecionadaChange)="vincular(u, $event)" placeholder="Vincular a…" />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
  styles: `
    .abas { display: flex; gap: 4px; border-bottom: 2px solid var(--borda); margin-bottom: 16px; flex-wrap: wrap; }
    .abas button { background: none; border: none; padding: 10px 16px; font-weight: 600; color: var(--cinza); border-bottom: 3px solid transparent; margin-bottom: -2px; }
    .abas button.ativa { color: var(--verde-escuro); border-bottom-color: var(--verde); }
    .selo { background: var(--aviso); color: #222; border-radius: 10px; padding: 0 7px; font-size: .75rem; margin-left: 4px; }
    h3 { margin-top: 0; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 14px; margin: 0 0 14px; }
    dt { color: var(--cinza); font-weight: 600; } dd { margin: 0; }
    .dica { font-weight: 400; color: var(--cinza); font-size: .8rem; }
    .topo { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .autor { font-size: .88rem; color: var(--cinza); }
    .filtro { margin-bottom: 12px; }
    .fotos { display: flex; gap: 16px; flex-wrap: wrap; }
    .foto-card { width: 240px; display: flex; flex-direction: column; gap: 6px; margin: 0 !important; }
    .foto { width: 100%; height: 240px; border-radius: 8px; }
    .tabela-rolagem { overflow-x: auto; }
    .vinculo { min-width: 240px; }
  `,
})
export class AdminPage implements OnInit {
  private api = inject(ApiService);
  private cacheFotos = inject(CacheFotos);
  protected sessao = inject(SessaoService);

  protected readonly aba = signal<Aba>('cadastros');
  protected readonly cadastros = signal<Usuario[]>([]);
  protected readonly solicitacoes = signal<Solicitacao[]>([]);
  protected readonly fotos = signal<Foto[]>([]);
  protected readonly usuarios = signal<Usuario[]>([]);
  protected readonly mostrarTodas = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly mensagem = signal<string | null>(null);

  protected pessoaDoUsuario: Record<number, PessoaResumo | null> = {};
  protected motivo: Record<number, string> = {};
  protected resposta: Record<number, string> = {};

  protected readonly rotuloTipo = rotuloTipoSolicitacao;
  protected readonly rotuloStatus = rotuloStatusSolicitacao;
  protected readonly rotuloStatusUsuario: Record<string, string> = {
    CADASTRO_INCOMPLETO: 'Cadastro incompleto',
    AGUARDANDO_APROVACAO: 'Aguardando aprovação',
    APROVADO: 'Aprovado',
    REJEITADO: 'Recusado',
  };

  ngOnInit(): void {
    this.sessao.atualizarPendencias();
    // Abre direto na aba que tem pendência
    const p = this.sessao.pendencias();
    if (p && !p.usuarios && p.solicitacoes) this.aba.set('solicitacoes');
    this.carregar();
  }

  protected abrir(aba: Aba): void {
    this.aba.set(aba);
    this.mensagem.set(null);
    this.carregar();
  }

  protected carregar(): void {
    this.erro.set(null);
    const falhou = (e: unknown) => this.erro.set(mensagemDeErro(e));
    switch (this.aba()) {
      case 'cadastros':
        this.api.usuarios('AGUARDANDO_APROVACAO').subscribe({ next: (l) => this.cadastros.set(l), error: falhou });
        break;
      case 'solicitacoes':
        this.api.solicitacoes(this.mostrarTodas() ? undefined : 'PENDENTE').subscribe({ next: (l) => this.solicitacoes.set(l), error: falhou });
        break;
      case 'fotos':
        this.api.fotosPendentes().subscribe({ next: (l) => this.fotos.set(l), error: falhou });
        break;
      case 'usuarios':
        this.api.usuarios().subscribe({ next: (l) => this.usuarios.set(l), error: falhou });
        break;
    }
  }

  protected aprovarUsuario(u: Usuario): void {
    this.executar(this.api.aprovarUsuario(u.id, this.pessoaDoUsuario[u.id]?.id ?? null), `Acesso de ${u.nomeCompleto} aprovado.`);
  }

  protected rejeitarUsuario(u: Usuario): void {
    if (!confirm(`Recusar o cadastro de ${u.nomeCompleto}?`)) return;
    this.executar(this.api.rejeitarUsuario(u.id, this.motivo[u.id] ?? ''), `Cadastro de ${u.nomeCompleto} recusado.`);
  }

  protected aprovarSolicitacao(s: Solicitacao): void {
    this.executar(this.api.aprovarSolicitacao(s.id, this.resposta[s.id] ?? ''), 'Solicitação aprovada e aplicada na árvore.');
  }

  protected rejeitarSolicitacao(s: Solicitacao): void {
    if (!this.resposta[s.id]?.trim()) {
      this.erro.set('Escreva uma resposta explicando por que a solicitação foi recusada.');
      return;
    }
    this.executar(this.api.rejeitarSolicitacao(s.id, this.resposta[s.id]), 'Solicitação recusada.');
  }

  protected aprovarFoto(f: Foto): void {
    this.executar(this.api.aprovarFoto(f.id), `Foto de ${f.pessoaNome} aprovada.`);
  }

  protected excluirFoto(f: Foto): void {
    if (!confirm('Recusar e apagar esta foto?')) return;
    this.cacheFotos.esquecer(f.id);
    this.executar(this.api.excluirFoto(f.id), 'Foto removida.');
  }

  protected resumoDe(u: Usuario): PessoaResumo | null {
    return u.pessoaId
      ? { id: u.pessoaId, nomeCompleto: u.pessoaNome ?? '', apelido: null, sexo: 'NAO_INFORMADO', dataNascimento: null, falecido: false, dataFalecimento: null, fotoId: null }
      : null;
  }

  protected vincular(u: Usuario, p: PessoaResumo | null): void {
    this.executar(
      this.api.vincularUsuarioPessoa(u.id, p?.id ?? null),
      p ? `${u.nomeCompleto} agora está ligado(a) a ${p.nomeCompleto}.` : `Vínculo de ${u.nomeCompleto} removido.`,
    );
  }

  private executar(chamada: Observable<unknown>, sucesso: string): void {
    this.erro.set(null);
    this.mensagem.set(null);
    chamada.subscribe({
      next: () => {
        this.mensagem.set(sucesso);
        this.sessao.atualizarPendencias();
        this.carregar();
      },
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }
}
