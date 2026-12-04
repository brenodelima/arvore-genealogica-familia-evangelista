import { Component, computed, input } from '@angular/core';
import { Pessoa, PessoaDados, Solicitacao } from '../core/models';
import { MOTIVOS_FIM, SEXOS, rotuloUniao } from '../core/util';

interface Linha {
  campo: string;
  atual?: string;
  proposto: string;
  mudou?: boolean;
}

const CAMPOS: { chave: keyof PessoaDados; rotulo: string }[] = [
  { chave: 'nomeCompleto', rotulo: 'Nome completo' },
  { chave: 'apelido', rotulo: 'Apelido' },
  { chave: 'sexo', rotulo: 'Sexo' },
  { chave: 'dataNascimento', rotulo: 'Nascimento' },
  { chave: 'localNascimento', rotulo: 'Local de nascimento' },
  { chave: 'falecido', rotulo: 'Falecido(a)' },
  { chave: 'dataFalecimento', rotulo: 'Falecimento' },
  { chave: 'localFalecimento', rotulo: 'Local de falecimento' },
  { chave: 'telefone', rotulo: 'Telefone' },
  { chave: 'biografia', rotulo: 'História' },
  { chave: 'paiId', rotulo: 'Pai (código)' },
  { chave: 'maeId', rotulo: 'Mãe (código)' },
];

function formatar(chave: keyof PessoaDados, valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (chave === 'sexo') return SEXOS.find((s) => s.valor === valor)?.rotulo ?? String(valor);
  if (chave === 'falecido') return valor ? 'Sim' : 'Não';
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor.split('-').reverse().join('/');
  return String(valor);
}

/** Mostra o que a solicitação propõe; em "informações extras", compara com o cadastro atual. */
@Component({
  selector: 'app-dados-solicitacao',
  template: `
    @if (linhas().length) {
      <table class="tabela compacta">
        <thead><tr><th>Campo</th>@if (comparar()) { <th>Hoje</th> }<th>{{ comparar() ? 'Proposto' : 'Valor' }}</th></tr></thead>
        <tbody>
          @for (l of linhas(); track l.campo) {
            <tr [class.mudou]="l.mudou"><td>{{ l.campo }}</td>@if (comparar()) { <td>{{ l.atual }}</td> }<td>{{ l.proposto }}</td></tr>
          }
        </tbody>
      </table>
    }
    @if (relacao(); as r) { <p class="relacao">{{ r }}</p> }
    @if (solicitacao().tipo === 'EXCLUSAO_PESSOA') {
      <p class="exclusao">Ao aprovar, a pessoa sai da árvore: os filhos ficam sem esse pai/mãe, e os relacionamentos e fotos dela são apagados. Não dá para desfazer.</p>
    }
  `,
  styles: `
    .compacta td, .compacta th { padding: 4px 8px; font-size: .85rem; }
    tr.mudou td { background: #fff6dc; font-weight: 600; }
    .relacao { font-size: .88rem; color: var(--cinza); margin: 6px 0 0; }
    .exclusao { font-size: .88rem; color: var(--perigo, #b42318); margin: 6px 0 0; }
  `,
})
export class DadosSolicitacaoComponent {
  readonly solicitacao = input.required<Solicitacao>();

  protected readonly comparar = computed(
    () => this.solicitacao().tipo === 'ALTERACAO_PESSOA' && !!this.solicitacao().pessoaAtual,
  );

  protected readonly linhas = computed<Linha[]>(() => {
    const s = this.solicitacao();
    const proposta: PessoaDados | undefined = s.dados?.pessoa;
    if (!proposta) return [];
    const atual: Pessoa | null = s.pessoaAtual;
    return CAMPOS.map(({ chave, rotulo }) => {
      const proposto = formatar(chave, proposta[chave]);
      if (!atual) return { campo: rotulo, proposto };
      const valorAtual = formatar(chave, (atual as unknown as PessoaDados)[chave]);
      return { campo: rotulo, atual: valorAtual, proposto, mudou: valorAtual !== proposto };
    }).filter((l) => l.mudou || (!atual && l.proposto !== '—') || (atual && l.campo === 'Nome completo'));
  });

  protected readonly relacao = computed(() => {
    const r = this.solicitacao().dados?.relacao;
    if (!r || r.tipo !== 'PARCEIRO_DE') return null;
    const tipo = r.tipoUniao ? rotuloUniao(r.tipoUniao) : 'Relacionamento';
    const fim = MOTIVOS_FIM.find((m) => m.valor === r.motivoFim)?.rotulo;
    const datas = [r.dataInicio && `início ${formatar('dataNascimento', r.dataInicio)}`, r.dataFim && `fim ${formatar('dataNascimento', r.dataFim)}`]
      .filter(Boolean)
      .join(', ');
    return `${tipo}${datas ? ' — ' + datas : ''}${fim ? ` (${fim})` : ''}`;
  });
}
