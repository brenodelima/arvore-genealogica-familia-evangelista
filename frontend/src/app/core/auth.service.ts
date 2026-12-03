import { Injectable } from '@angular/core';
import Keycloak from 'keycloak-js';

interface ConfiguracaoLogin {
  keycloakUrl: string;
  realm: string;
  clientId: string;
}

let keycloak: Keycloak | null = null;

/**
 * Chamado antes de abrir o site: se a pessoa não estiver logada, vai para a tela do Keycloak,
 * onde pode entrar com e-mail e senha ou com a conta Google.
 */
export async function iniciarLogin(): Promise<void> {
  const resposta = await fetch('config.json', { cache: 'no-store' });
  const config = (await resposta.json()) as ConfiguracaoLogin;
  keycloak = new Keycloak({ url: config.keycloakUrl, realm: config.realm, clientId: config.clientId });
  await keycloak.init({
    onLoad: 'login-required',
    pkceMethod: 'S256',
    checkLoginIframe: false,
  });
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private get kc(): Keycloak {
    if (!keycloak) throw new Error('Login não iniciado');
    return keycloak;
  }

  /** Token válido por pelo menos mais 30 segundos (renova se preciso). */
  async token(): Promise<string> {
    try {
      await this.kc.updateToken(30);
    } catch {
      await this.kc.login();
    }
    return this.kc.token ?? '';
  }

  get email(): string {
    return (this.kc.tokenParsed?.['email'] as string | undefined) ?? '';
  }

  /** Nome de usuário usado para entrar (o login é por usuário, não por e-mail). */
  get usuario(): string {
    return (this.kc.tokenParsed?.['preferred_username'] as string | undefined) ?? this.email;
  }

  sair(): void {
    this.kc.logout({ redirectUri: window.location.origin + '/' });
  }

  /** Abre a página da conta no Keycloak (trocar senha, vincular Google...). */
  minhaConta(): void {
    this.kc.accountManagement();
  }
}
