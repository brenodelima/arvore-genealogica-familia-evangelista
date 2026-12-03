import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Uniao, UniaoDados } from '../core/models';
import { MOTIVOS_FIM, TIPOS_UNIAO, mensagemDeErro, textoOuNulo } from '../core/util';

/** Edição de um relacionamento (administrador). */
@Component({
  selector: 'app-uniao-form',
  imports: [FormsModule, RouterLink],
  template: `
    @if (uniao(); as u) {
      <h1>Relacionamento: {{ u.pessoaA.nomeCompleto }} ♥ {{ u.pessoaB.nomeCompleto }}</h1>
      <form class="form painel" (ngSubmit)="salvar(u)">
        <div class="linha">
          <label>Tipo
            <select name="tipo" [(ngModel)]="dados.tipo">
              @for (t of tipos; track t.valor) { <option [value]="t.valor">{{ t.rotulo }}</option> }
            </select>
          </label>
          <label>Início <input type="date" name="inicio" [(ngModel)]="dados.dataInicio" /></label>
          <label>Fim <input type="date" name="fim" [(ngModel)]="dados.dataFim" /></label>
          <label>Motivo do fim
            <select name="motivo" [(ngModel)]="dados.motivoFim">
              <option [ngValue]="null">—</option>
              @for (m of motivos; track m.valor) { <option [value]="m.valor">{{ m.rotulo }}</option> }
            </select>
          </label>
        </div>
        <label>Observação <textarea name="obs" [(ngModel)]="dados.observacao" maxlength="1000"></textarea></label>
        @if (erro()) { <p class="erro">{{ erro() }}</p> }
        <div class="acoes">
          <button class="btn" type="submit">Salvar</button>
          <a class="btn secundario" [routerLink]="['/pessoa', u.pessoaA.id]">Cancelar</a>
        </div>
      </form>
    } @else if (erro()) {
      <p class="erro">{{ erro() }}</p>
    }
  `,
})
export class UniaoFormPage {
  private api = inject(ApiService);
  private router = inject(Router);

  readonly id = input.required<string>();
  protected readonly uniao = signal<Uniao | null>(null);
  protected readonly erro = signal<string | null>(null);
  protected dados!: UniaoDados;
  protected readonly tipos = TIPOS_UNIAO;
  protected readonly motivos = MOTIVOS_FIM;

  constructor() {
    effect(() => {
      const id = +this.id();
      untracked(() =>
        this.api.uniao(id).subscribe({
          next: (u) => {
            this.dados = {
              pessoaAId: u.pessoaA.id, pessoaBId: u.pessoaB.id, tipo: u.tipo, dataInicio: u.dataInicio,
              dataFim: u.dataFim, motivoFim: u.motivoFim, observacao: u.observacao,
            };
            this.uniao.set(u);
          },
          error: (e) => this.erro.set(mensagemDeErro(e)),
        }),
      );
    });
  }

  protected salvar(u: Uniao): void {
    const d = this.dados;
    const corpo: UniaoDados = {
      ...d,
      dataInicio: d.dataInicio || null,
      dataFim: d.dataFim || null,
      motivoFim: d.motivoFim || null,
      observacao: textoOuNulo(d.observacao),
    };
    this.api.atualizarUniao(u.id, corpo).subscribe({
      next: () => this.router.navigate(['/pessoa', u.pessoaA.id]),
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }
}
