import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { BuscaPessoaComponent } from '../componentes/busca-pessoa';
import { ApiService } from '../core/api.service';
import { PessoaDados, PessoaDetalhe, PessoaResumo, RelacaoDados, Sexo } from '../core/models';
import { SessaoService } from '../core/sessao.service';
import { SEXOS, apelidosRepetidos, listaApelidos, mensagemDeErro, textoOuNulo } from '../core/util';

type Modo = 'adicionar' | 'editar' | 'nova';
/** Relação do NOVO familiar com a pessoa de referência. */
type Relacao = 'PAI' | 'MAE' | 'FILHO' | 'PARCEIRO';
/** Algo que impede salvar: o campo (para marcar e levar até ele) e o aviso para a pessoa. */
type Problema = { campo: 'relacao' | 'outro' | 'nome' | 'apelido' | 'nasc' | 'fal'; texto: string };

/**
 * Formulário de familiar, em três situações:
 *  - adicionar: novo familiar ligado a alguém (pai, mãe, filho(a) ou parceiro(a) de...)
 *  - editar:    informações extras/correções (membro envia para aprovação; administrador grava direto)
 *  - nova/adicionar: familiar novo entra direto na árvore (membro aprovado ou administrador)
 *  - nova:      familiar sem ligação inicial (ex.: o primeiro da árvore)
 */
@Component({
  selector: 'app-pessoa-form',
  imports: [FormsModule, RouterLink, BuscaPessoaComponent],
  template: `
    <h1>{{ titulo() }}</h1>

    @if (enviado(); as msg) {
      <div class="painel">
        <p class="sucesso">{{ msg }}</p>
        <div class="acoes">
          @if (referencia(); as r) { <a class="btn" [routerLink]="['/pessoa', r.pessoa.id]">Voltar para {{ r.pessoa.nomeCompleto }}</a> }
          <a class="btn secundario" routerLink="/minhas-solicitacoes">Minhas solicitações</a>
        </div>
      </div>
    } @else if (pronto()) {
      <form class="form painel" (ngSubmit)="enviar()">
        @if (modo() === 'adicionar' && referencia(); as r) {
          <fieldset id="campo-relacao" tabindex="-1" [class.campo-invalido]="falta('relacao')">
            <legend><span class="obrigatorio">Quem é o novo familiar para <b>{{ r.pessoa.nomeCompleto }}</b>?</span></legend>
            <div class="opcoes">
              @for (o of opcoesRelacao; track o.valor) {
                <label class="check"><input type="radio" name="relacao" [value]="o.valor" [(ngModel)]="relacao" (ngModelChange)="aoMudarRelacao()" /> {{ o.rotulo }}</label>
              }
            </div>
            @if (falta('relacao')) { <span class="msg-campo">Escolha se é pai, mãe, filho(a) ou cônjuge/parceiro(a).</span> }

            @if (relacao === 'FILHO') {
              <label>Com quem {{ r.pessoa.nomeCompleto }} teve este filho(a)?
                <select name="outro" [(ngModel)]="outroGenitor">
                  @for (pc of parceiros(); track pc.id) { <option [value]="pc.id">{{ pc.nomeCompleto }}</option> }
                  <option value="buscar">Outra pessoa já cadastrada…</option>
                  <option value="">Não sei / não informado</option>
                </select>
              </label>
              @if (outroGenitor === 'buscar') {
                <label id="campo-outro" tabindex="-1" [class.campo-invalido]="falta('outro')"><span class="obrigatorio">Buscar o outro pai/mãe</span>
                  <app-busca-pessoa [(selecionada)]="outroBuscado" [excluir]="[r.pessoa.id]" />
                  @if (falta('outro')) { <span class="msg-campo">Escolha o outro pai/mãe na busca, ou volte e marque "Não sei / não informado".</span> }
                  <span class="dica">Se a pessoa ainda não está na árvore, cadastre-a antes como parceiro(a) de {{ r.pessoa.nomeCompleto }}.</span>
                </label>
              }
            }
          </fieldset>
        }

        <label [class.campo-invalido]="falta('nome')"><span class="obrigatorio">Nome completo</span>
          <input id="campo-nome" name="nomeCompleto" [(ngModel)]="dados.nomeCompleto" maxlength="200" />
          @if (falta('nome')) { <span class="msg-campo">Informe o nome completo da pessoa.</span> }
        </label>
        <div class="linha">
          <div class="apelidos" [class.campo-invalido]="avisoApelido() || falta('apelido')">
            <label for="campo-apelido">Apelidos <span class="dica">Pode ter mais de um; o primeiro aparece nos cartões da árvore.</span></label>
            @if (apelidos().length) {
              <div class="chips-apelido">
                @for (a of apelidos(); track a) {
                  <span class="chip-apelido">{{ a }}
                    <button type="button" (click)="removerApelido(a)" [attr.aria-label]="'Tirar o apelido ' + a" title="Tirar">×</button>
                  </span>
                }
              </div>
            }
            <div class="novo-apelido">
              <input id="campo-apelido" name="novoApelido" [ngModel]="novoApelido" (ngModelChange)="novoApelido = $event; avisoApelido.set(null)"
                maxlength="60" placeholder="Ex.: Zezinho"
                (keydown.enter)="$event.preventDefault(); adicionarApelido()" />
              <button type="button" class="btn secundario pequeno" (click)="adicionarApelido()" [disabled]="!novoApelido.trim()">Adicionar</button>
            </div>
            @if (avisoApelido() ?? (falta('apelido') ? textoDe('apelido') : null); as aviso) { <span class="msg-campo" role="alert">{{ aviso }}</span> }
          </div>
          <label>Sexo
            <select name="sexo" [(ngModel)]="dados.sexo" [disabled]="sexoTravado()">
              @for (s of sexos; track s.valor) { <option [value]="s.valor">{{ s.rotulo }}</option> }
            </select>
          </label>
        </div>
        <div class="linha">
          <label [class.campo-invalido]="falta('nasc')">Data de nascimento
            <input id="campo-nasc" type="date" name="nasc" [(ngModel)]="dados.dataNascimento" [max]="hoje" />
            @if (falta('nasc')) { <span class="msg-campo">{{ textoDe('nasc') }}</span> }
          </label>
          <label>Local de nascimento <input name="localNasc" [(ngModel)]="dados.localNascimento" maxlength="200" placeholder="Cidade - UF" /></label>
        </div>
        <label class="check"><input type="checkbox" name="falecido" [(ngModel)]="dados.falecido" /> Já faleceu</label>
        @if (dados.falecido) {
          <div class="linha">
            <label [class.campo-invalido]="falta('fal')">Data de falecimento
              <input id="campo-fal" type="date" name="fal" [(ngModel)]="dados.dataFalecimento" [max]="hoje" />
              @if (falta('fal')) { <span class="msg-campo">{{ textoDe('fal') }}</span> }
            </label>
            <label>Local de falecimento <input name="localFal" [(ngModel)]="dados.localFalecimento" maxlength="200" /></label>
          </div>
        } @else {
          <label>Telefone <input type="tel" name="telefone" [(ngModel)]="dados.telefone" maxlength="30" /></label>
        }
        <label>História, curiosidades, profissão…
          <textarea name="bio" [(ngModel)]="dados.biografia" maxlength="4000"></textarea>
        </label>

        @if (modo() !== 'adicionar') {
          <div class="linha">
            <label>Pai <app-busca-pessoa [(selecionada)]="pai" [excluir]="idsExcluidos()" /></label>
            <label>Mãe <app-busca-pessoa [(selecionada)]="mae" [excluir]="idsExcluidos()" /></label>
          </div>
        }

        @if (!direto()) {
          <label>De onde vem essa informação? <span class="dica">Opcional — ajuda o administrador a conferir.</span>
            <textarea name="obs" [(ngModel)]="observacao" maxlength="2000"></textarea>
          </label>
        }

        @if (tentou() && problemas().length) {
          <div id="aviso-campos" class="erro aviso-campos" role="alert" tabindex="-1">
            <b>{{ problemas().length === 1 ? 'Falta corrigir uma informação antes de salvar:' : 'Faltam ' + problemas().length + ' informações antes de salvar:' }}</b>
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
            {{ enviando() ? 'Enviando…' : direto() ? 'Salvar' : 'Enviar para aprovação' }}
          </button>
          <button class="btn secundario" type="button" (click)="voltar()">Cancelar</button>
          @if (!direto()) { <span class="dica">O administrador confere antes de aparecer na árvore.</span> }
        </div>
      </form>
    } @else if (erro()) {
      <p class="erro">{{ erro() }}</p>
    }
  `,
  styles: `
    fieldset { border: 1px solid var(--borda); border-radius: 9px; padding: 12px 14px; display: grid; gap: 12px; }
    fieldset.campo-invalido { border-color: var(--perigo); box-shadow: 0 0 0 3px #fdecea; }
    legend { padding: 0 6px; }
    .opcoes { display: flex; gap: 18px; flex-wrap: wrap; }
    .dica { font-weight: 400; color: var(--cinza); font-size: .8rem; }
    .apelidos { display: flex; flex-direction: column; gap: 6px; }
    .chips-apelido { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip-apelido { display: inline-flex; align-items: center; gap: 4px; padding: 3px 4px 3px 11px; border-radius: 999px;
      background: var(--verde-claro); border: 1px solid var(--borda); font-size: .88rem; }
    .chip-apelido button { border: 0; background: none; cursor: pointer; font-size: 1.05rem; line-height: 1; padding: 2px 6px;
      color: var(--cinza); border-radius: 999px; }
    .chip-apelido button:hover { color: var(--perigo); background: #fdecea; }
    .novo-apelido { display: flex; gap: 8px; align-items: center; }
    .novo-apelido input { flex: 1; min-width: 0; }
  `,
})
export class PessoaFormPage {
  private api = inject(ApiService);
  private router = inject(Router);
  protected sessao = inject(SessaoService);

  readonly modo = input<Modo>('nova');
  /** Pessoa de referência (adicionar) ou a pessoa editada (editar). */
  readonly id = input<string>();
  /** Query params: ?relacao=PAI|MAE|FILHO|PARCEIRO&outro=<id do outro genitor> */
  readonly relacaoInicial = input<string | undefined>(undefined, { alias: 'relacao' });
  readonly outro = input<string>();

  protected readonly referencia = signal<PessoaDetalhe | null>(null);
  protected readonly pronto = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly enviado = signal<string | null>(null);

  protected dados: PessoaDados = PessoaFormPage.vazio();
  protected relacao: Relacao | null = null;
  protected outroGenitor = '';
  protected outroBuscado: PessoaResumo | null = null;
  /** Já clicou em salvar: a partir daí os campos com problema ficam marcados e o aviso aparece. */
  protected readonly tentou = signal(false);
  protected pai: PessoaResumo | null = null;
  protected mae: PessoaResumo | null = null;
  protected observacao = '';
  /** O que está sendo digitado no campo de apelido, antes de clicar em Adicionar. */
  protected novoApelido = '';
  /** Aviso ao tentar adicionar um apelido que a pessoa já tem. */
  protected readonly avisoApelido = signal<string | null>(null);

  protected readonly sexos = SEXOS;
  protected readonly hoje = new Date().toISOString().substring(0, 10);
  protected readonly opcoesRelacao: { valor: Relacao; rotulo: string }[] = [
    { valor: 'PAI', rotulo: 'Pai' },
    { valor: 'MAE', rotulo: 'Mãe' },
    { valor: 'FILHO', rotulo: 'Filho(a)' },
    { valor: 'PARCEIRO', rotulo: 'Cônjuge / parceiro(a)' },
  ];

  /** Administrador grava direto; membro envia solicitação. */
  /** Grava sem passar pelo administrador: tudo do administrador e o cadastro de familiar novo do membro. */
  protected readonly direto = computed(() => this.sessao.admin() || this.modo() !== 'editar');
  protected readonly parceiros = computed(() =>
    (this.referencia()?.unioes ?? []).map((u) => u.parceiro).filter((p): p is PessoaResumo => !!p),
  );
  protected readonly idsExcluidos = computed(() => (this.modo() === 'editar' && this.id() ? [+this.id()!] : []));
  protected readonly titulo = computed(() => {
    const nome = this.referencia()?.pessoa.nomeCompleto ?? '';
    switch (this.modo()) {
      case 'adicionar': return `Adicionar familiar de ${nome}`;
      case 'editar': return this.direto() ? `Editar ${nome}` : `Informações sobre ${nome}`;
      default: return 'Cadastrar familiar';
    }
  });

  constructor() {
    effect(() => {
      const modo = this.modo();
      const id = this.id();
      untracked(() => this.iniciar(modo, id));
    });
  }

  protected sexoTravado(): boolean {
    return this.modo() === 'adicionar' && (this.relacao === 'PAI' || this.relacao === 'MAE');
  }

  protected aoMudarRelacao(): void {
    if (this.relacao === 'PAI') this.dados.sexo = 'MASCULINO';
    if (this.relacao === 'MAE') this.dados.sexo = 'FEMININO';
  }

  protected voltar(): void {
    const id = this.id();
    this.router.navigate(id ? ['/pessoa', id] : ['/']);
  }

  /** O que impede salvar, na ordem em que aparece na tela. */
  protected problemas(): Problema[] {
    const lista: Problema[] = [];
    const d = this.dados;
    if (this.modo() === 'adicionar' && this.referencia()) {
      if (!this.relacao) {
        lista.push({ campo: 'relacao', texto: `Escolha quem é o novo familiar para ${this.referencia()!.pessoa.nomeCompleto} (pai, mãe, filho(a) ou cônjuge).` });
      } else if (this.relacao === 'FILHO' && this.outroGenitor === 'buscar' && !this.outroBuscado) {
        lista.push({ campo: 'outro', texto: 'Escolha o outro pai/mãe na busca, ou marque "Não sei / não informado".' });
      }
    }
    if (!d.nomeCompleto?.trim()) lista.push({ campo: 'nome', texto: 'Informe o nome completo.' });
    const repetidos = apelidosRepetidos([...listaApelidos(d.apelido), ...listaApelidos(this.novoApelido)]);
    if (repetidos.length) lista.push({ campo: 'apelido', texto: textoRepetidos(repetidos) });
    if (d.dataNascimento && d.dataNascimento > this.hoje) {
      lista.push({ campo: 'nasc', texto: 'A data de nascimento não pode ser depois de hoje.' });
    }
    if (d.falecido && d.dataFalecimento) {
      if (d.dataFalecimento > this.hoje) {
        lista.push({ campo: 'fal', texto: 'A data de falecimento não pode ser depois de hoje.' });
      } else if (d.dataNascimento && d.dataFalecimento < d.dataNascimento) {
        lista.push({ campo: 'fal', texto: 'A data de falecimento não pode ser antes da data de nascimento.' });
      }
    }
    return lista;
  }

  protected falta(campo: string): boolean {
    return this.tentou() && this.problemas().some((p) => p.campo === campo);
  }

  protected textoDe(campo: string): string {
    return this.problemas().find((p) => p.campo === campo)?.texto ?? '';
  }

  /** Leva até o campo com problema (pelo aviso ou ao tentar salvar). */
  protected irPara(campo: string): void {
    const el = document.getElementById(`campo-${campo}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    (el.querySelector('input') ?? el).focus({ preventScroll: true });
  }

  protected enviar(): void {
    this.erro.set(null);
    this.tentou.set(true);
    const problemas = this.problemas();
    if (problemas.length) {
      // Espera o aviso e as marcas aparecerem antes de levar a pessoa até o primeiro problema
      setTimeout(() => this.irPara(problemas[0].campo));
      return;
    }
    const pessoa = this.montarPessoa();
    const ref = this.referencia();

    if (this.modo() === 'editar' && ref) {
      if (this.direto()) {
        this.executar(this.api.atualizarPessoa(ref.pessoa.id, pessoa), () => this.router.navigate(['/pessoa', ref.pessoa.id]));
      } else {
        this.executar(
          this.api.solicitar('ALTERACAO_PESSOA', { pessoaId: ref.pessoa.id, pessoa }, textoOuNulo(this.observacao)),
          () => this.enviado.set('Obrigado! Suas informações foram enviadas para o administrador aprovar.'),
        );
      }
      return;
    }

    let relacao: RelacaoDados | null = null;
    if (this.modo() === 'adicionar' && ref) {
      const relacaoMontada = this.montarRelacao(ref.pessoa.id);
      if (!relacaoMontada) return;
      relacao = relacaoMontada;
    }
    this.executar(this.api.solicitar('NOVA_PESSOA', { pessoa, relacao }, textoOuNulo(this.observacao)), (s) => {
      if (s.status === 'APROVADA' && s.pessoaCriadaId) {
        // Fica na página de quem acabou de ser cadastrado (voltar para o pai/mãe confundia e causava cadastros errados)
        this.router.navigate(['/pessoa', s.pessoaCriadaId]);
      } else {
        this.enviado.set(`Pronto! "${pessoa.nomeCompleto}" foi enviado(a) para aprovação do administrador.`);
      }
    });
  }

  private montarRelacao(referenciaId: number): RelacaoDados | null {
    switch (this.relacao) {
      case 'PAI': return { tipo: 'PAI_DE', pessoaId: referenciaId };
      case 'MAE': return { tipo: 'MAE_DE', pessoaId: referenciaId };
      case 'PARCEIRO':
        // O tipo e as datas do relacionamento não são pedidos: fica "Relacionamento", sem datas
        return { tipo: 'PARCEIRO_DE', pessoaId: referenciaId, tipoUniao: 'CASAMENTO' };
      case 'FILHO': {
        let outro: number | null = null;
        if (this.outroGenitor === 'buscar') {
          if (!this.outroBuscado) return null;
          outro = this.outroBuscado.id;
          // Liga os dois pais com um "Relacionamento", se ainda não tiverem um
          return { tipo: 'FILHO_DE', pessoaId: referenciaId, outroGenitorId: outro, tipoUniao: 'CASAMENTO' };
        } else if (this.outroGenitor) {
          outro = +this.outroGenitor;
        }
        return { tipo: 'FILHO_DE', pessoaId: referenciaId, outroGenitorId: outro };
      }
      default:
        return null;
    }
  }

  protected apelidos(): string[] {
    return listaApelidos(this.dados.apelido);
  }

  /**
   * Junta o que foi digitado à lista (aceita vários de uma vez, separados por vírgula).
   * Se algum já estiver na lista (ou vier repetido no que foi digitado), não adiciona nada e avisa qual é.
   */
  protected adicionarApelido(): void {
    const novos = listaApelidos(this.novoApelido);
    if (!novos.length) return;
    const lista = [...this.apelidos(), ...novos];
    const repetidos = apelidosRepetidos(lista);
    if (repetidos.length) {
      this.avisoApelido.set(textoRepetidos(repetidos));
      return;
    }
    this.dados.apelido = lista.join(', ');
    this.novoApelido = '';
    this.avisoApelido.set(null);
  }

  protected removerApelido(apelido: string): void {
    this.dados.apelido = textoOuNulo(this.apelidos().filter((a) => a !== apelido).join(', '));
    this.avisoApelido.set(null);
  }

  private montarPessoa(): PessoaDados {
    const d = this.dados;
    const adicionar = this.modo() === 'adicionar';
    return {
      nomeCompleto: d.nomeCompleto.trim(),
      apelido: textoOuNulo([...listaApelidos(d.apelido), ...listaApelidos(this.novoApelido)].join(', ')),
      sexo: d.sexo,
      dataNascimento: d.dataNascimento || null,
      localNascimento: textoOuNulo(d.localNascimento),
      falecido: d.falecido,
      dataFalecimento: d.falecido ? d.dataFalecimento || null : null,
      localFalecimento: d.falecido ? textoOuNulo(d.localFalecimento) : null,
      telefone: d.falecido ? null : textoOuNulo(d.telefone),
      biografia: textoOuNulo(d.biografia),
      paiId: adicionar ? null : (this.pai?.id ?? null),
      maeId: adicionar ? null : (this.mae?.id ?? null),
    };
  }

  private executar<T>(chamada: Observable<T>, sucesso: (r: T) => void): void {
    this.enviando.set(true);
    chamada.subscribe({
      next: (r) => {
        this.enviando.set(false);
        sucesso(r);
      },
      error: (e) => {
        this.enviando.set(false);
        this.erro.set(mensagemDeErro(e));
      },
    });
  }

  private iniciar(modo: Modo, id: string | undefined): void {
    this.pronto.set(false);
    this.enviado.set(null);
    this.tentou.set(false);
    this.dados = PessoaFormPage.vazio();
    this.pai = this.mae = this.outroBuscado = null;
    this.observacao = '';
    this.novoApelido = '';
    this.avisoApelido.set(null);
    if (!id || modo === 'nova') {
      this.referencia.set(null);
      this.pronto.set(true);
      return;
    }
    this.api.detalhe(+id).subscribe({
      next: (d) => {
        this.referencia.set(d);
        if (modo === 'editar') {
          const p = d.pessoa;
          this.dados = {
            nomeCompleto: p.nomeCompleto, apelido: p.apelido, sexo: p.sexo, dataNascimento: p.dataNascimento,
            localNascimento: p.localNascimento, falecido: p.falecido, dataFalecimento: p.dataFalecimento,
            localFalecimento: p.localFalecimento, telefone: p.telefone, biografia: p.biografia,
            paiId: p.paiId, maeId: p.maeId,
          };
          this.pai = d.pai;
          this.mae = d.mae;
        } else {
          const inicial = this.relacaoInicial();
          this.relacao = (['PAI', 'MAE', 'FILHO', 'PARCEIRO'] as Relacao[]).includes(inicial as Relacao) ? (inicial as Relacao) : null;
          this.aoMudarRelacao();
          this.outroGenitor = this.outro() ?? (this.parceiros()[0]?.id?.toString() ?? '');
        }
        this.pronto.set(true);
      },
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }

  private static vazio(): PessoaDados {
    return {
      nomeCompleto: '', apelido: null, sexo: 'NAO_INFORMADO' as Sexo, dataNascimento: null, localNascimento: null,
      falecido: false, dataFalecimento: null, localFalecimento: null, telefone: null, biografia: null, paiId: null, maeId: null,
    };
  }
}

/** "O apelido "Zé" já está na lista." / "Os apelidos "Zé" e "Tião" já estão na lista." */
function textoRepetidos(repetidos: string[]): string {
  const nomes = repetidos.map((a) => `"${a}"`);
  if (nomes.length === 1) return `O apelido ${nomes[0]} já está na lista.`;
  return `Os apelidos ${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]} já estão na lista.`;
}
