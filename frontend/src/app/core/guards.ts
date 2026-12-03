import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessaoService } from './sessao.service';

/** Só entra na árvore quem completou o cadastro e foi aprovado pelo administrador. */
export const aprovadoGuard: CanActivateFn = async () => {
  const sessao = inject(SessaoService);
  const router = inject(Router);
  const usuario = await sessao.carregar();
  switch (usuario.status) {
    case 'APROVADO':
      return true;
    case 'CADASTRO_INCOMPLETO':
      return router.parseUrl('/completar-cadastro');
    default:
      return router.parseUrl('/aguardando');
  }
};

export const adminGuard: CanActivateFn = async () => {
  const sessao = inject(SessaoService);
  const router = inject(Router);
  await sessao.carregar();
  return sessao.admin() ? true : router.parseUrl('/');
};
