import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { iniciarLogin } from './app/core/auth.service';

// Primeiro garante o login no Keycloak (tela com "Entrar com Google"), depois abre o site
iniciarLogin()
  .then(() => bootstrapApplication(App, appConfig))
  .catch((erro) => {
    console.error(erro);
    document.body.innerHTML =
      '<div class="carregando-inicial">Não foi possível conectar ao serviço de login. Tente novamente em instantes.</div>';
  });
