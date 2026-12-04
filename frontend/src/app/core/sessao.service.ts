import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { Pendencias, Usuario } from './models';

/**
 * Situação de quem está usando o site: visitante (sem login) ou usuário logado (cadastro, aprovação,
 * perfil), mais as pendências do administrador.
 */
@Injectable({ providedIn: 'root' })
export class SessaoService {
  private api = inject(ApiService);
  private auth = inject(AuthService);

  /** null = visitante (ou ainda carregando). */
  readonly usuario = signal<Usuario | null>(null);
  readonly pendencias = signal<Pendencias | null>(null);
  readonly logado = signal(this.auth.logado);
  readonly admin = computed(() => this.usuario()?.admin === true && this.usuario()?.status === 'APROVADO');
  /** Pode pedir inclusões e alterações, enviar fotos... (cadastro aprovado). */
  readonly podeEditar = computed(() => this.usuario()?.status === 'APROVADO');
  readonly totalPendencias = computed(() => {
    const p = this.pendencias();
    return p ? p.usuarios + p.solicitacoes + p.fotos : 0;
  });

  /** O usuário logado; null para visitantes. */
  async carregar(forcar = false): Promise<Usuario | null> {
    if (!this.auth.logado) return null;
    const atual = this.usuario();
    if (atual && !forcar) return atual;
    const usuario = await firstValueFrom(this.api.eu());
    this.usuario.set(usuario);
    if (usuario.admin && usuario.status === 'APROVADO') this.atualizarPendencias();
    return usuario;
  }

  definir(usuario: Usuario): void {
    this.usuario.set(usuario);
  }

  atualizarPendencias(): void {
    this.api.pendencias().subscribe({ next: (p) => this.pendencias.set(p), error: () => {} });
  }
}
