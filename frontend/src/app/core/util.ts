import { HttpErrorResponse } from '@angular/common/http';
import { PessoaResumo, Sexo, StatusSolicitacao, TipoRelacao, TipoSolicitacao, TipoUniao } from './models';

export const SEXOS: { valor: Sexo; rotulo: string }[] = [
  { valor: 'MASCULINO', rotulo: 'Masculino' },
  { valor: 'FEMININO', rotulo: 'Feminino' },
  { valor: 'NAO_INFORMADO', rotulo: 'Não informado' },
];

export function rotuloUniao(tipo: TipoUniao | null): string {
  // Todo relacionamento aparece só como "Relacionamento", qualquer que seja o tipo gravado.
  return tipo ? 'Relacionamento' : 'Relacionamento não cadastrado';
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

type ComDatas = { dataNascimento: string | null; falecido: boolean; dataFalecimento: string | null };

/** Data "AAAA-MM-DD" em [ano, mês, dia], sem fuso horário (new Date("AAAA-MM-DD") pode cair no dia anterior). */
function partesData(data: string): [number, number, number] {
  const [a, m, d] = data.substring(0, 10).split('-').map(Number);
  return [a, m, d];
}

/**
 * Idade em anos completos: hoje, para quem está vivo; congelada na data do falecimento, para quem já faleceu.
 * null quando não dá para saber (sem nascimento, ou falecido sem a data do falecimento).
 */
export function idade(p: ComDatas, hoje: Date = new Date()): number | null {
  if (!p.dataNascimento) return null;
  let fim: [number, number, number];
  if (p.falecido || p.dataFalecimento) {
    if (!p.dataFalecimento) return null;
    fim = partesData(p.dataFalecimento);
  } else {
    fim = [hoje.getFullYear(), hoje.getMonth() + 1, hoje.getDate()];
  }
  const [an, mn, dn] = partesData(p.dataNascimento);
  let anos = fim[0] - an;
  if (fim[1] < mn || (fim[1] === mn && fim[2] < dn)) anos--;
  return anos >= 0 ? anos : null;
}

/** "28 anos", "1 ano", "menos de 1 ano" (vivos) ou "faleceu aos 80 anos" (falecidos); '' se não dá para saber. */
export function textoIdade(p: ComDatas, hoje: Date = new Date()): string {
  const i = idade(p, hoje);
  if (i === null) return '';
  const quanto = i === 0 ? 'menos de 1 ano' : i === 1 ? '1 ano' : `${i} anos`;
  if (!(p.falecido || p.dataFalecimento)) return quanto;
  return i === 0 ? 'faleceu com menos de 1 ano' : `faleceu aos ${quanto}`;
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

/** "Zé, Zezinho" → ["Zé", "Zezinho"]. A pessoa pode ter vários apelidos, guardados separados por vírgula. */
export function listaApelidos(apelido: string | null | undefined): string[] {
  return (apelido ?? '').split(',').map((a) => a.trim()).filter(Boolean);
}

/** Para comparar apelidos: "  ZÉ  " e "ze" são o mesmo apelido. */
function chaveApelido(apelido: string): string {
  return apelido.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Apelidos que aparecem mais de uma vez na lista (sem diferença de acento nem de maiúsculas),
 * do jeito em que foram escritos na repetição: ["Zé", "Seu Zé", "ze"] → ["ze"].
 */
export function apelidosRepetidos(lista: string[]): string[] {
  const vistos = new Set<string>();
  const repetidos: string[] = [];
  for (const a of lista) {
    const chave = chaveApelido(a);
    if (vistos.has(chave)) repetidos.push(a);
    else vistos.add(chave);
  }
  return repetidos;
}

/** O primeiro apelido, usado nos espaços pequenos (cartões, caminho da árvore). Vazio se não tiver. */
export function primeiroApelido(apelido: string | null | undefined): string {
  return listaApelidos(apelido)[0] ?? '';
}

const LIGACOES = new Set(['da', 'das', 'de', 'do', 'dos', 'e', "d'"]);

/**
 * Nome curto para espaços pequenos: o apelido (se houver) ou o primeiro nome com a inicial do seguinte.
 * "Ester Evangelista" → "Ester E."; "Maria do Carmo" → "Maria C."; "Lenicia" → "Lenicia".
 */
export function nomeAbreviado(p: { nomeCompleto: string; apelido?: string | null }): string {
  const apelido = primeiroApelido(p.apelido);
  if (apelido) return apelido;
  const partes = p.nomeCompleto.trim().split(/\s+/);
  const seguinte = partes.slice(1).find((parte) => !LIGACOES.has(parte.toLowerCase()));
  return seguinte ? `${partes[0]} ${seguinte[0].toUpperCase()}.` : partes[0];
}

/** Primeiro e último nome: "João Carlos da Silva Evangelista" → "João Evangelista". */
export function nomeCurto(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  return partes.length > 2 ? `${partes[0]} ${partes[partes.length - 1]}` : nome;
}
