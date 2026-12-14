export type Sexo = 'MASCULINO' | 'FEMININO' | 'NAO_INFORMADO';
export type TipoUniao = 'CASAMENTO' | 'UNIAO_ESTAVEL' | 'NAMORO' | 'RELACIONAMENTO_EVENTUAL' | 'OUTRO';
export type MotivoFimUniao = 'DIVORCIO' | 'SEPARACAO' | 'VIUVEZ' | 'OUTRO';
export type TipoRelacao = 'PAI_DE' | 'MAE_DE' | 'FILHO_DE' | 'PARCEIRO_DE';
export type TipoSolicitacao = 'NOVA_PESSOA' | 'ALTERACAO_PESSOA' | 'NOVO_VINCULO' | 'EXCLUSAO_PESSOA' | 'CORRECAO_VINCULO';
export type StatusSolicitacao = 'PENDENTE' | 'APROVADA' | 'REJEITADA';
export type StatusUsuario = 'CADASTRO_INCOMPLETO' | 'AGUARDANDO_APROVACAO' | 'APROVADO' | 'REJEITADO';

export interface Usuario {
  id: number;
  email: string | null;
  nomeCompleto: string | null;
  dataNascimento: string | null;
  telefone: string | null;
  parentescoInformado: string | null;
  perfil: 'ADMIN' | 'MEMBRO';
  status: StatusUsuario;
  admin: boolean;
  pessoaId: number | null;
  pessoaNome: string | null;
  pessoaFotoId: number | null;
  motivoRejeicao: string | null;
  criadoEm: string;
  analisadoEm: string | null;
}

export interface PessoaResumo {
  id: number;
  nomeCompleto: string;
  apelido: string | null;
  sexo: Sexo;
  dataNascimento: string | null;
  falecido: boolean;
  dataFalecimento: string | null;
  fotoId: number | null;
}

export interface Pessoa {
  id: number;
  nomeCompleto: string;
  apelido: string | null;
  sexo: Sexo;
  dataNascimento: string | null;
  localNascimento: string | null;
  falecido: boolean;
  dataFalecimento: string | null;
  localFalecimento: string | null;
  telefone: string | null;
  biografia: string | null;
  paiId: number | null;
  maeId: number | null;
  atualizadoEm: string;
}

/** Dados enviados para cadastrar/alterar uma pessoa. */
export interface PessoaDados {
  nomeCompleto: string;
  apelido: string | null;
  sexo: Sexo;
  dataNascimento: string | null;
  localNascimento: string | null;
  falecido: boolean;
  dataFalecimento: string | null;
  localFalecimento: string | null;
  telefone: string | null;
  biografia: string | null;
  paiId: number | null;
  maeId: number | null;
}

export interface UniaoNo {
  uniaoId: number | null;
  tipo: TipoUniao | null;
  dataInicio: string | null;
  dataFim: string | null;
  motivoFim: MotivoFimUniao | null;
  observacao: string | null;
  parceiro: PessoaResumo | null;
  filhos: DescendenteNo[];
}

export interface DescendenteNo {
  pessoa: PessoaResumo;
  unioes: UniaoNo[];
  temMaisAbaixo: boolean;
}

export interface AncestralNo {
  pessoa: PessoaResumo;
  pai: AncestralNo | null;
  mae: AncestralNo | null;
  temMaisAcima: boolean;
}

export interface Arvore {
  pessoa: PessoaResumo;
  pai: AncestralNo | null;
  mae: AncestralNo | null;
  unioes: UniaoNo[];
}

export interface Foto {
  id: number;
  pessoaId: number;
  pessoaNome: string;
  legenda: string | null;
  aprovada: boolean;
  enviadaPor: string | null;
  criadoEm: string;
}

export interface PessoaDetalhe {
  pessoa: Pessoa;
  pai: PessoaResumo | null;
  mae: PessoaResumo | null;
  unioes: UniaoNo[];
  irmaos: { pessoa: PessoaResumo; meioIrmao: boolean }[];
  fotos: Foto[];
  fotosRestantes: number;
}

export interface RelacaoDados {
  tipo: TipoRelacao;
  pessoaId: number;
  outroGenitorId?: number | null;
  tipoUniao?: TipoUniao | null;
  dataInicio?: string | null;
  dataFim?: string | null;
  motivoFim?: MotivoFimUniao | null;
}

export interface Solicitacao {
  id: number;
  tipo: TipoSolicitacao;
  status: StatusSolicitacao;
  resumo: string;
  dados: any;
  observacao: string | null;
  resposta: string | null;
  autorId: number;
  autorNome: string | null;
  autorEmail: string | null;
  pessoaReferencia: PessoaResumo | null;
  pessoaAtual: Pessoa | null;
  pessoaCriadaId: number | null;
  analisadoPor: string | null;
  criadoEm: string;
  analisadoEm: string | null;
}

export interface Uniao {
  id: number;
  pessoaA: PessoaResumo;
  pessoaB: PessoaResumo;
  tipo: TipoUniao;
  dataInicio: string | null;
  dataFim: string | null;
  motivoFim: MotivoFimUniao | null;
  observacao: string | null;
}

export interface UniaoDados {
  pessoaAId: number;
  pessoaBId: number;
  tipo: TipoUniao;
  dataInicio: string | null;
  dataFim: string | null;
  motivoFim: MotivoFimUniao | null;
  observacao: string | null;
}

export interface Pendencias {
  usuarios: number;
  solicitacoes: number;
  fotos: number;
}

export type TipoEvento = 'NASCIMENTO' | 'FALECIMENTO' | 'UNIAO';

export interface EventoLinhaDoTempo {
  tipo: TipoEvento;
  data: string;
  titulo: string;
  pessoaId: number | null;
  outraPessoaId: number | null;
}

export interface NovoMembro {
  pessoa: PessoaResumo;
  parentesco: string | null;
  cadastradoEm: string;
  fotos: number;
}

export interface Painel {
  totalPessoas: number;
  totalFotos: number;
  geracoes: number;
  raiz: PessoaResumo | null;
  novosMembros: NovoMembro[];
  linhaDoTempo: EventoLinhaDoTempo[];
  memorias: Foto[];
}

/** Vídeo da família no YouTube e os familiares que aparecem nele. */
export interface Video {
  id: number;
  youtubeId: string;
  titulo: string;
  descricao: string | null;
  pessoas: PessoaResumo[];
  criadoEm: string;
}

export interface VideoDados {
  link: string;
  titulo: string;
  descricao: string | null;
  pessoaIds: number[];
}

/** Um jeito de duas pessoas serem parentes (com casamentos dentro da família pode haver mais de um). */
export interface VinculoParentesco {
  natureza: 'SANGUE' | 'CASAMENTO';
  /** O que a primeira pessoa é da segunda, ex.: "Primo de primeiro grau". */
  titulo: string;
  frase: string;
  lados: string[];
  ancestrais: PessoaResumo[];
  /** Da primeira pessoa até o ancestral em comum (inclusive). */
  caminhoA: PessoaResumo[];
  caminhoB: PessoaResumo[];
  via: PessoaResumo | null;
}

export interface Parentesco {
  a: PessoaResumo;
  b: PessoaResumo;
  vinculos: VinculoParentesco[];
}

// ---- acessos ao site (administrador)
export interface ContagemAcessos {
  visitas: number;
  aparelhos: number;
}

export interface VisitasDoDia {
  dia: string;
  visitas: number;
}

export interface VisitasPorAparelho {
  dispositivo: string;
  trintaDias: number;
  total: number;
}

export interface LocalConhecido {
  pais: string;
  estado: string | null;
  cidade: string | null;
}

/** Só os campos preenchidos filtram. Datas em AAAA-MM-DD. */
export interface FiltroVisitas {
  usuario?: number;
  comLogin?: boolean;
  pais?: string;
  estado?: string;
  cidade?: string;
  ip?: string;
  dispositivo?: string;
  de?: string;
  ate?: string;
}

export interface PessoaQueAcessou {
  usuarioId: number;
  nome: string | null;
  email: string | null;
  telefone: string | null;
  admin: boolean;
  pessoaId: number | null;
  primeiroAcesso: string;
  /** null = só entrou antes de a contagem existir. */
  ultimoAcesso: string | null;
  ultimoLocal: string | null;
  visitas: number;
  paginas: number;
}

export interface ResumoAcessos {
  registradoDesde: string | null;
  hoje: ContagemAcessos;
  seteDias: ContagemAcessos;
  trintaDias: ContagemAcessos;
  total: ContagemAcessos;
  porDia: VisitasDoDia[];
  porAparelho: VisitasPorAparelho[];
  pessoas: PessoaQueAcessou[];
  locais: LocalConhecido[];
}

export interface Visita {
  id: number;
  /** null = visitante sem login. */
  nome: string | null;
  inicio: string;
  ultimaAtividade: string;
  paginas: number;
  dispositivo: string;
  sistema: string;
  navegador: string;
  /** null nas visitas gravadas antes de o IP ser guardado. */
  ip: string | null;
  local: string | null;
}

export interface PaginaVisitas {
  visitas: Visita[];
  total: number;
  temMais: boolean;
}
