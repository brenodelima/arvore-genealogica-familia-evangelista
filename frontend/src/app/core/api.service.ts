import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Arvore,
  EventoLinhaDoTempo,
  FiltroVisitas,
  Foto,
  PaginaVisitas,
  Painel,
  Parentesco,
  Pendencias,
  Pessoa,
  PessoaDados,
  PessoaDetalhe,
  PessoaResumo,
  ResumoAcessos,
  Solicitacao,
  StatusSolicitacao,
  StatusUsuario,
  TipoSolicitacao,
  Uniao,
  UniaoDados,
  Usuario,
  Video,
  VideoDados,
} from './models';

/** Todas as chamadas à API do backend Quarkus. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  // ---- descobrir parentesco
  parentesco(a: number, b: number): Observable<Parentesco> {
    return this.http.get<Parentesco>('/api/parentesco', { params: new HttpParams().set('a', a).set('b', b) });
  }

  // ---- vídeos da família
  videos(pessoaId?: number): Observable<Video[]> {
    const params = pessoaId ? new HttpParams().set('pessoa', pessoaId) : undefined;
    return this.http.get<Video[]>('/api/videos', { params });
  }
  criarVideo(dados: VideoDados): Observable<Video> {
    return this.http.post<Video>('/api/videos', dados);
  }
  atualizarVideo(id: number, dados: VideoDados): Observable<Video> {
    return this.http.put<Video>(`/api/videos/${id}`, dados);
  }
  excluirVideo(id: number): Observable<void> {
    return this.http.delete<void>(`/api/videos/${id}`);
  }

  // ---- usuário logado
  eu(): Observable<Usuario> {
    return this.http.get<Usuario>('/api/me');
  }
  completarCadastro(dados: {
    nomeCompleto: string;
    dataNascimento: string;
    telefone: string;
    parentescoInformado: string | null;
  }): Observable<Usuario> {
    return this.http.put<Usuario>('/api/me', dados);
  }

  // ---- página inicial, linha do tempo e memórias
  painel(): Observable<Painel> {
    return this.http.get<Painel>('/api/painel');
  }
  linhaDoTempo(ordem: 'recentes' | 'antigos'): Observable<EventoLinhaDoTempo[]> {
    return this.http.get<EventoLinhaDoTempo[]>('/api/linha-do-tempo', { params: new HttpParams().set('ordem', ordem) });
  }
  memorias(limite = 200): Observable<Foto[]> {
    return this.http.get<Foto[]>('/api/memorias', { params: new HttpParams().set('limite', limite) });
  }

  // ---- pessoas e árvore
  buscarPessoas(busca: string): Observable<PessoaResumo[]> {
    return this.http.get<PessoaResumo[]>('/api/pessoas', { params: new HttpParams().set('busca', busca) });
  }
  todasPessoas(): Observable<PessoaResumo[]> {
    return this.http.get<PessoaResumo[]>('/api/pessoas', { params: new HttpParams().set('limite', 2000) });
  }
  pessoaInicial(): Observable<PessoaResumo | null> {
    return this.http.get<PessoaResumo | null>('/api/pessoas/inicial');
  }
  raizDaFamilia(): Observable<PessoaResumo | null> {
    return this.http.get<PessoaResumo | null>('/api/pessoas/raiz');
  }
  detalhe(id: number): Observable<PessoaDetalhe> {
    return this.http.get<PessoaDetalhe>(`/api/pessoas/${id}`);
  }
  arvore(id: number, acima: number, abaixo: number): Observable<Arvore> {
    const params = new HttpParams().set('acima', acima).set('abaixo', abaixo);
    return this.http.get<Arvore>(`/api/pessoas/${id}/arvore`, { params });
  }
  atualizarPessoa(id: number, dados: PessoaDados): Observable<Pessoa> {
    return this.http.put<Pessoa>(`/api/pessoas/${id}`, dados);
  }
  excluirPessoa(id: number): Observable<void> {
    return this.http.delete<void>(`/api/pessoas/${id}`);
  }

  // ---- fotos
  enviarFoto(pessoaId: number, arquivo: File, legenda: string): Observable<Foto> {
    const form = new FormData();
    form.append('arquivo', arquivo);
    form.append('legenda', legenda);
    return this.http.post<Foto>(`/api/pessoas/${pessoaId}/fotos`, form);
  }
  arquivoFoto(id: number): Observable<Blob> {
    return this.http.get(`/api/fotos/${id}/arquivo`, { responseType: 'blob' });
  }
  fotosPendentes(): Observable<Foto[]> {
    return this.http.get<Foto[]>('/api/fotos/pendentes');
  }
  aprovarFoto(id: number): Observable<Foto> {
    return this.http.post<Foto>(`/api/fotos/${id}/aprovar`, {});
  }
  excluirFoto(id: number): Observable<void> {
    return this.http.delete<void>(`/api/fotos/${id}`);
  }

  // ---- relacionamentos (administrador)
  uniao(id: number): Observable<Uniao> {
    return this.http.get<Uniao>(`/api/unioes/${id}`);
  }
  atualizarUniao(id: number, dados: UniaoDados): Observable<Uniao> {
    return this.http.put<Uniao>(`/api/unioes/${id}`, dados);
  }
  excluirUniao(id: number): Observable<void> {
    return this.http.delete<void>(`/api/unioes/${id}`);
  }

  // ---- solicitações
  solicitar(tipo: TipoSolicitacao, dados: unknown, observacao: string | null): Observable<Solicitacao> {
    return this.http.post<Solicitacao>('/api/solicitacoes', { tipo, dados, observacao });
  }
  minhasSolicitacoes(): Observable<Solicitacao[]> {
    return this.http.get<Solicitacao[]>('/api/solicitacoes/minhas');
  }

  // ---- acessos ao site
  registrarAcesso(navegadorId: string): Observable<void> {
    return this.http.post<void>('/api/acessos', { navegadorId });
  }
  resumoAcessos(): Observable<ResumoAcessos> {
    return this.http.get<ResumoAcessos>('/api/admin/acessos');
  }
  visitas(filtro: FiltroVisitas, pagina: number): Observable<PaginaVisitas> {
    const params = new HttpParams({ fromObject: { ...filtro, pagina } });
    return this.http.get<PaginaVisitas>('/api/admin/acessos/visitas', { params });
  }

  // ---- administrador
  pendencias(): Observable<Pendencias> {
    return this.http.get<Pendencias>('/api/admin/pendencias');
  }
  usuarios(status?: StatusUsuario): Observable<Usuario[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<Usuario[]>('/api/admin/usuarios', { params });
  }
  aprovarUsuario(id: number, pessoaId: number | null): Observable<Usuario> {
    return this.http.post<Usuario>(`/api/admin/usuarios/${id}/aprovar`, { pessoaId });
  }
  rejeitarUsuario(id: number, motivo: string): Observable<Usuario> {
    return this.http.post<Usuario>(`/api/admin/usuarios/${id}/rejeitar`, { motivo });
  }
  vincularUsuarioPessoa(id: number, pessoaId: number | null): Observable<Usuario> {
    return this.http.put<Usuario>(`/api/admin/usuarios/${id}/pessoa`, { pessoaId });
  }
  solicitacoes(status?: StatusSolicitacao): Observable<Solicitacao[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<Solicitacao[]>('/api/admin/solicitacoes', { params });
  }
  aprovarSolicitacao(id: number, resposta: string): Observable<Solicitacao> {
    return this.http.post<Solicitacao>(`/api/admin/solicitacoes/${id}/aprovar`, { resposta });
  }
  rejeitarSolicitacao(id: number, resposta: string): Observable<Solicitacao> {
    return this.http.post<Solicitacao>(`/api/admin/solicitacoes/${id}/rejeitar`, { resposta });
  }
}
