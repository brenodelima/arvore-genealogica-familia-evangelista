import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { EMPTY, catchError, concatMap, filter } from 'rxjs';
import { ApiService } from './api.service';

const CHAVE_NAVEGADOR = 'arvore.navegador';

/**
 * Avisa o servidor a cada tela aberta, para a contagem de acessos da administração.
 * O código do navegador é aleatório e só serve para contar aparelhos diferentes. O servidor guarda também o IP.
 */
@Injectable({ providedIn: 'root' })
export class RegistroAcessosService {
  private api = inject(ApiService);
  private router = inject(Router);

  iniciar(): void {
    const navegadorId = this.codigoDoNavegador();
    if (!navegadorId) return;
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        // Um aviso por vez: dois juntos no começo virariam duas visitas. Se falhar, o site segue normal.
        concatMap(() => this.api.registrarAcesso(navegadorId).pipe(catchError(() => EMPTY))),
      )
      .subscribe();
  }

  private codigoDoNavegador(): string | null {
    // randomUUID só existe em HTTPS ou localhost
    if (typeof crypto.randomUUID !== 'function') return null;
    const novo = crypto.randomUUID();
    try {
      const salvo = localStorage.getItem(CHAVE_NAVEGADOR);
      if (salvo && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(salvo)) return salvo;
      localStorage.setItem(CHAVE_NAVEGADOR, novo);
    } catch {
      // navegador sem armazenamento: o código vale só enquanto o site estiver aberto
    }
    return novo;
  }
}
