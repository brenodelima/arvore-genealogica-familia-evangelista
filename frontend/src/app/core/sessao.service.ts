import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { Pendencias, Usuario } from './models';

/** Situação do usuário logado (cadastro, aprovação, perfil) e pendências do administrador. */
@Injectable({ providedIn: 'root' })
export class SessaoService {
  private api = inject(ApiService);

  readonly usuario = signal<Usuario | null>(null);
  readonly pendencias = signal<Pendencias | null>(null);
  readonly admin = computed(() => this.usuario()?.admin === true && this.usuario()?.status === 'APROVADO');
  readonly totalPendencias = computed(() => {
    const p = this.pendencias();
    return p ? p.usuarios + p.solicitacoes + p.fotos : 0;
  });

  async carregar(forcar = false): Promise<Usuario> {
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
