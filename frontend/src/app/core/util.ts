import { HttpErrorResponse } from '@angular/common/http';
import { MotivoFimUniao, PessoaResumo, Sexo, StatusSolicitacao, TipoRelacao, TipoSolicitacao, TipoUniao } from './models';

/**
 * Tipos oferecidos nos formulários. "Relacionamento" é o genérico (o antigo "Casamento"; o OUTRO foi unido a ele).
 */
export const TIPOS_UNIAO: { valor: TipoUniao; rotulo: string }[] = [
  { valor: 'CASAMENTO', rotulo: 'Relacionamento' },
  { valor: 'UNIAO_ESTAVEL', rotulo: 'União estável' },
  { valor: 'NAMORO', rotulo: 'Namoro' },
];

/** Rótulos de todos os tipos, inclusive os que não são mais oferecidos (registros antigos). */
const ROTULOS_UNIAO: Record<TipoUniao, string> = {
  CASAMENTO: 'Relacionamento',
  UNIAO_ESTAVEL: 'União estável',
  NAMORO: 'Namoro',
  RELACIONAMENTO_EVENTUAL: 'Relacionamento eventual',
  OUTRO: 'Relacionamento',
};

export const MOTIVOS_FIM: { valor: MotivoFimUniao; rotulo: string }[] = [
  { valor: 'DIVORCIO', rotulo: 'Divórcio' },
  { valor: 'SEPARACAO', rotulo: 'Separação' },
  { valor: 'VIUVEZ', rotulo: 'Viuvez' },
  { valor: 'OUTRO', rotulo: 'Outro' },
];

export const SEXOS: { valor: Sexo; rotulo: string }[] = [
  { valor: 'MASCULINO', rotulo: 'Masculino' },
  { valor: 'FEMININO', rotulo: 'Feminino' },
  { valor: 'NAO_INFORMADO', rotulo: 'Não informado' },
];

export function rotuloUniao(tipo: TipoUniao | null): string {
  if (!tipo) return 'Relacionamento não cadastrado';
  return ROTULOS_UNIAO[tipo] ?? tipo;
}

export function rotuloMotivoFim(motivo: MotivoFimUniao | null): string {
  return motivo ? (MOTIVOS_FIM.find((m) => m.valor === motivo)?.rotulo ?? motivo) : '';
}

export function rotuloSexo(sexo: Sexo): string {
  return SEXOS.find((s) => s.valor === sexo)?.rotulo ?? sexo;
}

export function rotuloTipoSolicitacao(tipo: TipoSolicitacao): string {
  return {
    NOVA_PESSOA: 'Novo familiar',
    ALTERACAO_PESSOA: 'Informações extras',
    NOVO_VINCULO: 'Novo vínculo',
    EXCLUSAO_PESSOA: 'Pedido de exclusão',
    CORRECAO_VINCULO: 'Correção de vínculo',
  }[tipo];
}

export function rotuloStatusSolicitacao(status: StatusSolicitacao): string {
  return { PENDENTE: 'Aguardando aprovação', APROVADA: 'Aprovada', REJEITADA: 'Recusada' }[status];
}

export function rotuloRelacao(tipo: TipoRelacao): string {
  return { PAI_DE: 'Pai de', MAE_DE: 'Mãe de', FILHO_DE: 'Filho(a) de', PARCEIRO_DE: 'Parceiro(a) de' }[tipo];
}

/** "1940 – 2010", "n. 1975", "✝ 2001"... */
export function anos(p: { dataNascimento: string | null; falecido: boolean; dataFalecimento: string | null }): string {
  const nasc = p.dataNascimento?.substring(0, 4);
  const fal = p.dataFalecimento?.substring(0, 4);
  if (nasc && fal) return `${nasc} – ${fal}`;
  if (nasc && p.falecido) return `${nasc} – ✝`;
  if (nasc) return `n. ${nasc}`;
  if (fal) return `✝ ${fal}`;
  return p.falecido ? '✝' : '';
}

export function periodo(inicio: string | null, fim: string | null): string {
  const i = inicio?.substring(0, 4);
  const f = fim?.substring(0, 4);
  if (i && f) return `${i} – ${f}`;
  if (i) return `desde ${i}`;
  if (f) return `até ${f}`;
  return '';
}

export function iniciais(p: PessoaResumo | null): string {
  if (!p) return '?';
  const partes = p.nomeCompleto.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
}

/** Mensagem legível de um erro da API (regra de negócio ou validação). */
export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof HttpErrorResponse) {
    const corpo = erro.error;
    if (corpo?.mensagem) return corpo.mensagem;
    if (Array.isArray(corpo?.violations) && corpo.violations.length) {
      return corpo.violations.map((v: { message: string }) => v.message).join(' ');
    }
    if (erro.status === 0) return 'Sem conexão com o servidor.';
    if (erro.status === 403) return 'Você não tem permissão para isso.';
    if (erro.status === 404) return 'Registro não encontrado.';
  }
  return 'Ocorreu um erro inesperado. Tente novamente.';
}

/** Valor de um campo de texto: vazio vira nulo. */
export function textoOuNulo(valor: string | null | undefined): string | null {
  return valor && valor.trim() ? valor.trim() : null;
}

/** "2024-05-12" ou "2024-05-12T10:00:00" → "12/05/2024". */
export function dataBR(iso: string | null | undefined): string {
  if (!iso) return '';
  const [a, m, d] = iso.substring(0, 10).split('-');
  return d && m && a ? `${d}/${m}/${a}` : iso;
}

const LIGACOES = new Set(['da', 'das', 'de', 'do', 'dos', 'e', "d'"]);

/**
 * Nome curto para espaços pequenos: o apelido (se houver) ou o primeiro nome com a inicial do seguinte.
 * "Ester Evangelista" → "Ester E."; "Maria do Carmo" → "Maria C."; "Lenicia" → "Lenicia".
 */
export function nomeAbreviado(p: { nomeCompleto: string; apelido?: string | null }): string {
  if (p.apelido?.trim()) return p.apelido.trim();
  const partes = p.nomeCompleto.trim().split(/\s+/);
  const seguinte = partes.slice(1).find((parte) => !LIGACOES.has(parte.toLowerCase()));
  return seguinte ? `${partes[0]} ${seguinte[0].toUpperCase()}.` : partes[0];
}

/** Primeiro e último nome: "João Carlos da Silva Evangelista" → "João Evangelista". */
export function nomeCurto(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  return partes.length > 2 ? `${partes[0]} ${partes[partes.length - 1]}` : nome;
}
