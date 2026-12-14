import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { ResumoAcessos, Visita, VisitasDoDia } from '../core/models';
import { mensagemDeErro } from '../core/util';

/** Aba "Acessos" da administração: quantas visitas o site teve, quem entrou e as visitas mais recentes. */
@Component({
  selector: 'app-acessos',
  imports: [DatePipe, DecimalPipe, RouterLink],
  template: `
    @if (erro()) { <p class="erro">{{ erro() }}</p> }

    @if (resumo(); as r) {
      <p class="nota">
        @if (r.registradoDesde) { Contando desde {{ r.registradoDesde | date: "dd/MM/yyyy 'às' HH:mm" }}. }
        @else { A contagem começa na próxima visita ao site. }
        Uma visita vale até a pessoa ficar 30 minutos sem abrir nenhuma tela.
      </p>

      <div class="numeros">
        @for (n of numeros(); track n.rotulo) {
          <div class="painel numero">
            <span class="rotulo">{{ n.rotulo }}</span>
            <strong>{{ n.visitas | number: '1.0-0' : 'pt-BR' }}</strong>
            <small>{{ n.visitas === 1 ? 'visita' : 'visitas' }} · {{ n.aparelhos }} {{ n.aparelhos === 1 ? 'aparelho' : 'aparelhos' }}</small>
          </div>
        }
      </div>

      <div class="painel">
        <div class="cabecalho">
          <h3>Visitas por dia</h3>
          <span class="leitura" aria-live="polite">
            @if (diaEmFoco(); as d) { {{ d.dia | date: 'dd/MM/yyyy' }}: <b>{{ d.visitas }}</b> {{ d.visitas === 1 ? 'visita' : 'visitas' }} }
            @else { Últimos 30 dias · maior dia: <b>{{ maximo() }}</b> }
          </span>
        </div>
        <div class="grafico" (mouseleave)="diaEmFoco.set(null)">
          @for (d of r.porDia; track d.dia) {
            <button type="button" class="dia" (mouseenter)="diaEmFoco.set(d)" (focus)="diaEmFoco.set(d)" (blur)="diaEmFoco.set(null)"
              (click)="diaEmFoco.set(d)" [attr.aria-label]="(d.dia | date: 'dd/MM/yyyy') + ': ' + d.visitas + ' visitas'">
              <span class="barra" [style.height.%]="altura(d)"></span>
            </button>
          }
        </div>
        <div class="eixo">
          <span>{{ r.porDia[0].dia | date: 'dd/MM' }}</span>
          <span>{{ r.porDia[15].dia | date: 'dd/MM' }}</span>
          <span>hoje</span>
        </div>
      </div>

      <div class="painel">
        <h3>Quem já entrou com login ({{ r.pessoas.length }})</h3>
        <div class="rolagem">
          <table class="tabela">
            <thead><tr><th>Nome</th><th>Contato</th><th>Primeiro acesso</th><th>Último acesso</th><th>Último local</th><th class="num">Visitas</th><th class="num">Telas abertas</th></tr></thead>
            <tbody>
              @for (p of r.pessoas; track p.usuarioId) {
                <tr>
                  <td>
                    @if (p.pessoaId) { <a [routerLink]="['/pessoa', p.pessoaId]">{{ p.nome || 'Sem nome' }}</a> }
                    @else { {{ p.nome || 'Sem nome' }} }
                    @if (p.admin) { <span class="chip aprovada">admin</span> }
                  </td>
                  <td>{{ p.email || '—' }}@if (p.telefone) { <br /><small>{{ p.telefone }}</small> }</td>
                  <td class="data">{{ p.primeiroAcesso | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td class="data">
                    @if (p.ultimoAcesso) { {{ p.ultimoAcesso | date: 'dd/MM/yyyy HH:mm' }} }
                    @else { <span class="vazio">antes da contagem</span> }
                  </td>
                  <td>{{ p.ultimoLocal || '—' }}</td>
                  <td class="num">{{ p.visitas }}</td>
                  <td class="num">{{ p.paginas }}</td>
                </tr>
              } @empty { <tr><td colspan="7" class="vazio">Ninguém entrou com login ainda.</td></tr> }
            </tbody>
          </table>
        </div>
      </div>

      <div class="painel">
        <h3>Visitas mais recentes</h3>
        <p class="nota">O local vem do IP e é aproximado: em geral é a cidade do provedor de internet, que pode não ser a da pessoa,
          principalmente no 4G/5G. Localização por <a href="https://db-ip.com" target="_blank" rel="noopener">DB-IP</a>.</p>
        <div class="rolagem">
          <table class="tabela">
            <thead><tr><th>Quem</th><th>Começou em</th><th>Última tela às</th><th class="num">Telas abertas</th><th>Local aproximado e IP</th><th>Aparelho</th></tr></thead>
            <tbody>
              @for (v of visitas(); track v.id) {
                <tr>
                  <td>@if (v.nome) { {{ v.nome }} } @else { <span class="vazio">Visitante sem login</span> }</td>
                  <td class="data">{{ v.inicio | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td class="data">{{ v.ultimaAtividade | date: 'HH:mm' }}</td>
                  <td class="num">{{ v.paginas }}</td>
                  <td>{{ v.local || '—' }}@if (v.ip) { <br /><small class="ip">{{ v.ip }}</small> }</td>
                  <td>{{ v.dispositivo }} <small>{{ v.sistema }} · {{ v.navegador }}</small></td>
                </tr>
              } @empty { <tr><td colspan="6" class="vazio">Nenhuma visita registrada ainda.</td></tr> }
            </tbody>
          </table>
        </div>
        @if (temMais()) {
          <button class="btn secundario pequeno mais" [disabled]="carregando()" (click)="carregarVisitas()">Mostrar mais</button>
        }
      </div>
    } @else if (!erro()) { <p class="vazio">Carregando…</p> }
  `,
  styles: `
    h3 { margin: 0 0 12px; }
    small { color: var(--cinza); }
    .nota { color: var(--cinza); font-size: .88rem; margin: 0 0 14px; }
    .numeros { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 14px; margin-bottom: 18px; }
    .numero { display: flex; flex-direction: column; gap: 2px; margin: 0 !important; padding: 16px 18px; }
    .numero .rotulo { font-size: .85rem; font-weight: 600; color: var(--cinza); }
    .numero strong { font-size: 2rem; line-height: 1.2; color: var(--marinho); }
    .cabecalho { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
    .leitura { font-size: .88rem; color: var(--cinza); }
    .leitura b { color: var(--marinho); }
    .grafico { display: flex; height: 150px; border-bottom: 1px solid var(--borda); }
    .dia { flex: 1; min-width: 0; height: 100%; padding: 0 1px; border: none; background: none; display: flex; align-items: flex-end; justify-content: center; }
    .dia:hover, .dia:focus-visible { background: #f5f1e8; outline: none; }
    .barra { width: 100%; max-width: 24px; border-radius: 4px 4px 0 0; background: var(--azul); }
    .eixo { display: flex; justify-content: space-between; margin-top: 6px; font-size: .78rem; color: var(--cinza); }
    .rolagem { overflow-x: auto; }
    .num { text-align: right !important; font-variant-numeric: tabular-nums; }
    .data { white-space: nowrap; }
    .ip { overflow-wrap: anywhere; }
    .mais { margin-top: 14px; }
  `,
})
export class AcessosComponent implements OnInit {
  private api = inject(ApiService);

  protected readonly resumo = signal<ResumoAcessos | null>(null);
  protected readonly visitas = signal<Visita[]>([]);
  protected readonly temMais = signal(false);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly diaEmFoco = signal<VisitasDoDia | null>(null);
  private pagina = 0;

  protected readonly numeros = computed(() => {
    const r = this.resumo();
    return r
      ? [
          { rotulo: 'Hoje', ...r.hoje },
          { rotulo: 'Últimos 7 dias', ...r.seteDias },
          { rotulo: 'Últimos 30 dias', ...r.trintaDias },
          { rotulo: 'Total', ...r.total },
        ]
      : [];
  });
  protected readonly maximo = computed(() => Math.max(0, ...(this.resumo()?.porDia.map((d) => d.visitas) ?? [])));

  ngOnInit(): void {
    this.api.resumoAcessos().subscribe({ next: (r) => this.resumo.set(r), error: (e) => this.erro.set(mensagemDeErro(e)) });
    this.carregarVisitas();
  }

  protected carregarVisitas(): void {
    this.carregando.set(true);
    this.api.visitas(this.pagina).subscribe({
      next: (p) => {
        // Visitas novas empurram a lista entre uma página e outra: não repete as que já estão na tela
        const vistas = new Set(this.visitas().map((v) => v.id));
        this.visitas.update((l) => [...l, ...p.visitas.filter((v) => !vistas.has(v.id))]);
        this.temMais.set(p.temMais);
        this.pagina++;
        this.carregando.set(false);
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }

  protected altura(d: VisitasDoDia): number {
    return d.visitas ? Math.max(3, (d.visitas / this.maximo()) * 100) : 0;
  }
}
