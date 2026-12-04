import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { SessaoService } from './sessao.service';

/**
 * Endereço /login: abre a tela de login e, depois de entrar, volta para o início.
 * Quem já entrou vai direto para o início. (O site em si nunca pede login só para ver.)
 */
export const loginGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.logado) return router.parseUrl('/');
  await auth.entrar('/');
  return false;
};

/**
 * Telas de visualização: abertas a todos. Só quem entrou e ainda não preencheu o cadastro
 * é levado a completá-lo primeiro.
 */
export const visitaGuard: CanActivateFn = async () => {
  const sessao = inject(SessaoService);
  const router = inject(Router);
  const usuario = await sessao.carregar().catch(() => null);
  return usuario?.status === 'CADASTRO_INCOMPLETO' ? router.parseUrl('/completar-cadastro') : true;
};

/** Telas de inclusão e alteração: pedem o login e o cadastro aprovado pelo administrador. */
export const aprovadoGuard: CanActivateFn = async (_rota, estado) => {
  const auth = inject(AuthService);
  const sessao = inject(SessaoService);
  const router = inject(Router);
  if (!auth.logado) {
    await auth.entrar(estado.url);
    return false;
  }
  const usuario = await sessao.carregar();
  switch (usuario?.status) {
    case 'APROVADO':
      return true;
    case 'CADASTRO_INCOMPLETO':
      return router.parseUrl('/completar-cadastro');
    default:
      return router.parseUrl('/aguardando');
  }
};

/** Telas que só precisam do login (completar cadastro, aguardando aprovação). */
export const logadoGuard: CanActivateFn = async (_rota, estado) => {
  const auth = inject(AuthService);
  if (!auth.logado) {
    await auth.entrar(estado.url);
    return false;
  }
  return true;
};

export const adminGuard: CanActivateFn = async () => {
  const sessao = inject(SessaoService);
  const router = inject(Router);
  await sessao.carregar();
  return sessao.admin() ? true : router.parseUrl('/');
};
