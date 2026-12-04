import { Injectable } from '@angular/core';
import Keycloak from 'keycloak-js';

interface ConfiguracaoLogin {
  keycloakUrl: string;
  realm: string;
  clientId: string;
}

let keycloak: Keycloak | null = null;

/** Marca de que esta pessoa já entrou neste navegador: só então vale conferir a sessão no Keycloak. */
const CHAVE_JA_ENTROU = 'arvore.ja-entrou';

/**
 * Chamado antes de abrir o site. O site é aberto a todos para visualização: o login é opcional.
 * Quem já entrou antes neste navegador tem a sessão conferida (e renovada) no Keycloak; visitantes
 * não passam pelo Keycloak. A volta da tela de login (código no endereço) é tratada aqui também.
 */
export async function iniciarLogin(): Promise<void> {
  const resposta = await fetch('config.json', { cache: 'no-store' });
  const config = (await resposta.json()) as ConfiguracaoLogin;
  keycloak = new Keycloak({ url: config.keycloakUrl, realm: config.realm, clientId: config.clientId });
  const jaEntrou = localStorage.getItem(CHAVE_JA_ENTROU) === 'sim';
  const autenticado = await keycloak.init({
    ...(jaEntrou ? { onLoad: 'check-sso' as const } : {}),
    pkceMethod: 'S256',
    checkLoginIframe: false,
  });
  if (autenticado) {
    localStorage.setItem(CHAVE_JA_ENTROU, 'sim');
  } else {
    localStorage.removeItem(CHAVE_JA_ENTROU);
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  /** Entrou com usuário e senha (false = visitante). */
  get logado(): boolean {
    return keycloak?.authenticated === true;
  }

  /** Token válido por pelo menos mais 30 segundos (renova se preciso). Vazio para visitantes. */
  async token(): Promise<string> {
    if (!keycloak || !this.logado) return '';
    try {
      await keycloak.updateToken(30);
    } catch {
      // a sessão acabou no Keycloak: pede o login de novo, voltando para a mesma página
      await this.entrar();
    }
    return keycloak.token ?? '';
  }

  get email(): string {
    return (keycloak?.tokenParsed?.['email'] as string | undefined) ?? '';
  }

  /** Nome de usuário usado para entrar (o login é por usuário, não por e-mail). */
  get usuario(): string {
    return (keycloak?.tokenParsed?.['preferred_username'] as string | undefined) ?? this.email;
  }

  /** Vai para a tela de login e volta para a página informada (padrão: a atual). */
  entrar(destino?: string): Promise<void> {
    const url = destino ? window.location.origin + destino : window.location.href;
    return keycloak ? keycloak.login({ redirectUri: url }) : Promise.resolve();
  }

  /** Tela de cadastro do Keycloak ("Cadastre-se"). */
  cadastrar(): Promise<void> {
    return keycloak ? keycloak.register({ redirectUri: window.location.href }) : Promise.resolve();
  }

  sair(): void {
    localStorage.removeItem(CHAVE_JA_ENTROU);
    keycloak?.logout({ redirectUri: window.location.origin + '/' });
  }

  /** Abre a página da conta no Keycloak (trocar senha...). */
  minhaConta(): void {
    keycloak?.accountManagement();
  }
}
