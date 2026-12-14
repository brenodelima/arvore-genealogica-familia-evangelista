import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../core/api.service';
import { FiltroVisitas, ResumoAcessos, Visita, VisitasDoDia } from '../core/models';
import { mensagemDeErro } from '../core/util';
import { SecaoComponent } from './secao';

/** O que está escolhido na tela; vazio = não filtra. quem: "", "com", "sem" ou o id do usuário. */
interface CamposFiltro {
  quem: string;
  pais: string;
  estado: string;
  cidade: string;
  ip: string;
  dispositivo: string;
  de: string;
  ate: string;
}

const SEM_FILTRO: CamposFiltro = { quem: '', pais: '', estado: '', cidade: '', ip: '', dispositivo: '', de: '', ate: '' };

/** Aba "Acessos" da administração: quantas visitas o site teve, quem entrou e as visitas mais recentes. */
@Component({
  selector: 'app-acessos',
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink, SecaoComponent],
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

      <app-secao titulo="Visitas por dia" chave="acessos-dia">
        <div class="cabecalho">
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
      </app-secao>

      <app-secao titulo="Celular ou computador?" chave="acessos-aparelho">
        <div class="cabecalho">
          <select class="periodo" aria-label="Período do gráfico de aparelhos" [ngModel]="periodoAparelhos()" (ngModelChange)="periodoAparelhos.set($event)">
            <option value="trintaDias">Últimos 30 dias</option>
            <option value="total">Desde o início</option>
          </select>
        </div>
        @if (totalAparelhos()) {
          <ul class="aparelhos">
            @for (a of aparelhos(); track a.nome) {
              <li [title]="a.nome + ': ' + a.visitas + ' de ' + totalAparelhos() + ' visitas'">
                <span class="nome">{{ a.nome }}</span>
                <span class="trilho"><span class="fatia" [style.width.%]="a.parte"></span></span>
                <span class="valor"><b>{{ a.parte | number: '1.0-0' }}%</b> <small>{{ a.visitas }} {{ a.visitas === 1 ? 'visita' : 'visitas' }}</small></span>
              </li>
            }
          </ul>
        } @else { <p class="vazio">Nenhuma visita neste período.</p> }
      </app-secao>

      <app-secao [titulo]="'Quem já entrou com login (' + r.pessoas.length + ')'" chave="acessos-pessoas">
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
      </app-secao>

      <app-secao titulo="Visitas" chave="acessos-visitas">
        <p class="nota">O local vem do IP e é aproximado: em geral é a cidade do provedor de internet, que pode não ser a da pessoa,
          principalmente no 4G/5G. Localização por <a href="https://db-ip.com" target="_blank" rel="noopener">DB-IP</a>.</p>

        <div class="filtros">
          <label>Quem
            <select [ngModel]="filtro().quem" (ngModelChange)="filtrar({ quem: $event })">
              <option value="">Todos</option>
              <option value="com">Todos com login</option>
              <option value="sem">Visitantes sem login</option>
              @for (p of r.pessoas; track p.usuarioId) { <option [value]="p.usuarioId">{{ p.nome || p.email || 'Sem nome' }}</option> }
            </select>
          </label>
          <label>País
            <select [ngModel]="filtro().pais" (ngModelChange)="filtrar({ pais: $event, estado: '', cidade: '' })">
              <option value="">Todos</option>
              @for (p of paises(); track p) { <option [value]="p">{{ p }}</option> }
            </select>
          </label>
          <label>Estado
            <select [ngModel]="filtro().estado" (ngModelChange)="filtrar({ estado: $event, cidade: '' })">
              <option value="">Todos</option>
              @for (e of estados(); track e) { <option [value]="e">{{ e }}</option> }
            </select>
          </label>
          <label>Cidade
            <select [ngModel]="filtro().cidade" (ngModelChange)="filtrar({ cidade: $event })">
              <option value="">Todas</option>
              @for (c of cidades(); track c) { <option [value]="c">{{ c }}</option> }
            </select>
          </label>
          <label>IP
            <input [ngModel]="filtro().ip" (ngModelChange)="filtrar({ ip: $event }, 350)" placeholder="Inteiro ou só o começo" maxlength="45" />
          </label>
          <label>Aparelho
            <select [ngModel]="filtro().dispositivo" (ngModelChange)="filtrar({ dispositivo: $event })">
              <option value="">Todos</option>
              @for (a of r.porAparelho; track a.dispositivo) { <option [value]="a.dispositivo">{{ a.dispositivo }}</option> }
            </select>
          </label>
          <label>De <input type="date" [ngModel]="filtro().de" (ngModelChange)="filtrar({ de: $event })" /></label>
          <label>Até <input type="date" [ngModel]="filtro().ate" (ngModelChange)="filtrar({ ate: $event })" /></label>
        </div>
        <div class="resultado">
          <span aria-live="polite"><b>{{ totalVisitas() | number: '1.0-0' : 'pt-BR' }}</b>
            {{ totalVisitas() === 1 ? 'visita' : 'visitas' }}{{ filtrando() ? (totalVisitas() === 1 ? ' encontrada' : ' encontradas') : '' }}</span>
          @if (filtrando()) { <button type="button" class="btn-link" (click)="limparFiltro()">Limpar filtros</button> }
        </div>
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
              } @empty { <tr><td colspan="6" class="vazio">{{ filtrando() ? 'Nenhuma visita com esses filtros.' : 'Nenhuma visita registrada ainda.' }}</td></tr> }
            </tbody>
          </table>
        </div>
        @if (temMais()) {
          <button class="btn secundario pequeno mais" [disabled]="carregando()" (click)="carregarVisitas()">Mostrar mais</button>
        }
      </app-secao>
    } @else if (!erro()) { <p class="vazio">Carregando…</p> }
  `,
  styles: `
    small { color: var(--cinza); }
    .nota { color: var(--cinza); font-size: .88rem; margin: 0 0 14px; }
    .numeros { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 14px; margin-bottom: 18px; }
    .numero { display: flex; flex-direction: column; gap: 2px; margin: 0 !important; padding: 16px 18px; }
    .numero .rotulo { font-size: .85rem; font-weight: 600; color: var(--cinza); }
    .numero strong { font-size: 2rem; line-height: 1.2; color: var(--marinho); }
    .cabecalho { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
    .leitura { font-size: .88rem; color: var(--cinza); }
    .leitura b { color: var(--marinho); }
    .grafico { display: flex; height: 150px; border-bottom: 1px solid var(--borda); }
    .dia { flex: 1; min-width: 0; height: 100%; padding: 0 1px; border: none; background: none; display: flex; align-items: flex-end; justify-content: center; }
    .dia:hover, .dia:focus-visible { background: #f5f1e8; outline: none; }
    .barra { width: 100%; max-width: 24px; border-radius: 4px 4px 0 0; background: var(--azul); }
    .eixo { display: flex; justify-content: space-between; margin-top: 6px; font-size: .78rem; color: var(--cinza); }
    .periodo { padding: 6px 10px; font-size: .85rem; }
    .aparelhos { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .aparelhos li { display: grid; grid-template-columns: 92px 1fr 130px; align-items: center; gap: 12px; }
    .aparelhos .nome { font-weight: 600; font-size: .9rem; }
    .aparelhos .valor { white-space: nowrap; font-variant-numeric: tabular-nums; }
    .aparelhos small { margin-left: 6px; }
    .trilho { height: 18px; }
    .fatia { display: block; height: 100%; border-radius: 0 4px 4px 0; background: var(--azul); }
    .filtros { display: grid; grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); gap: 12px; }
    .filtros select, .filtros input { width: 100%; min-width: 0; }
    .resultado { display: flex; gap: 14px; align-items: baseline; margin: 14px 0 6px; font-size: .9rem; }
    .rolagem { overflow-x: auto; }
    .num { text-align: right !important; font-variant-numeric: tabular-nums; }
    .data { white-space: nowrap; }
    .ip { overflow-wrap: anywhere; }
    @media (max-width: 560px) { .aparelhos li { grid-template-columns: 84px 1fr auto; } .aparelhos small { display: none; } .filtros { grid-template-columns: 1fr 1fr; } }
    .mais { margin-top: 14px; }
  `,
})
export class AcessosComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);

  protected readonly resumo = signal<ResumoAcessos | null>(null);
  protected readonly visitas = signal<Visita[]>([]);
  protected readonly temMais = signal(false);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly diaEmFoco = signal<VisitasDoDia | null>(null);
  protected readonly totalVisitas = signal(0);
  protected readonly filtro = signal<CamposFiltro>(SEM_FILTRO);
  protected readonly filtrando = computed(() => Object.values(this.filtro()).some((v) => !!v));
  protected readonly periodoAparelhos = signal<'trintaDias' | 'total'>('trintaDias');
  private pagina = 0;
  private busca?: Subscription;
  private espera?: ReturnType<typeof setTimeout>;

  protected readonly totalAparelhos = computed(() =>
    (this.resumo()?.porAparelho ?? []).reduce((soma, a) => soma + a[this.periodoAparelhos()], 0),
  );
  protected readonly aparelhos = computed(() =>
    (this.resumo()?.porAparelho ?? []).map((a) => {
      const visitas = a[this.periodoAparelhos()];
      return { nome: a.dispositivo, visitas, parte: (visitas / this.totalAparelhos()) * 100 };
    }),
  );

  // Cada lista só mostra o que combina com a escolha anterior (país → estado → cidade)
  protected readonly paises = computed(() => this.opcoes('pais'));
  protected readonly estados = computed(() => this.opcoes('estado'));
  protected readonly cidades = computed(() => this.opcoes('cidade'));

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

  ngOnDestroy(): void {
    clearTimeout(this.espera);
    this.busca?.unsubscribe();
  }

  /** espera: para o campo digitado, em milissegundos, para não consultar a cada letra. */
  protected filtrar(mudanca: Partial<CamposFiltro>, espera = 0): void {
    this.filtro.update((f) => ({ ...f, ...mudanca }));
    clearTimeout(this.espera);
    // A resposta de uma consulta antiga não pode chegar depois e trocar a lista
    this.busca?.unsubscribe();
    this.espera = setTimeout(() => {
      this.pagina = 0;
      this.carregarVisitas();
    }, espera);
  }

  protected limparFiltro(): void {
    this.filtrar(SEM_FILTRO);
  }

  private opcoes(campo: 'pais' | 'estado' | 'cidade'): string[] {
    const f = this.filtro();
    const valores = (this.resumo()?.locais ?? [])
      .filter((l) => campo === 'pais' || ((!f.pais || l.pais === f.pais) && (campo === 'estado' || !f.estado || l.estado === f.estado)))
      .map((l) => l[campo])
      .filter((v): v is string => !!v);
    return [...new Set(valores)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  /** Só o que está preenchido vai para o servidor. */
  private parametros(): FiltroVisitas {
    const { quem, ip, ...resto } = this.filtro();
    const p: Record<string, string | number | boolean> = {};
    if (quem === 'com' || quem === 'sem') p['comLogin'] = quem === 'com';
    else if (quem) p['usuario'] = Number(quem);
    if (ip.trim()) p['ip'] = ip.trim();
    for (const [campo, valor] of Object.entries(resto)) if (valor) p[campo] = valor;
    return p as FiltroVisitas;
  }

  protected carregarVisitas(): void {
    this.carregando.set(true);
    this.erro.set(null);
    const primeira = this.pagina === 0;
    this.busca = this.api.visitas(this.parametros(), this.pagina).subscribe({
      next: (p) => {
        // Visitas novas empurram a lista entre uma página e outra: não repete as que já estão na tela
        const atuais = primeira ? [] : this.visitas();
        const vistas = new Set(atuais.map((v) => v.id));
        this.visitas.set([...atuais, ...p.visitas.filter((v) => !vistas.has(v.id))]);
        this.totalVisitas.set(p.total);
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
