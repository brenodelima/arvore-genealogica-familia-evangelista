import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { iniciarLogin } from './app/core/auth.service';

// Confere se há alguém logado (o login é opcional: visitantes navegam pela árvore) e abre o site.
// Se o serviço de login estiver fora do ar, o site abre do mesmo jeito, só para visualização.
iniciarLogin()
  .catch((erro) => console.error('Serviço de login indisponível', erro))
  .then(() => bootstrapApplication(App, appConfig))
  .catch((erro) => console.error(erro));
