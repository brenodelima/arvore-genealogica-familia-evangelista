import { Routes } from '@angular/router';
import { adminGuard, aprovadoGuard, loginGuard, logadoGuard, visitaGuard } from './core/guards';

export const routes: Routes = [
  // Só abre a tela de login; não tem página própria
  { path: 'login', canActivate: [loginGuard], children: [] },
  {
    path: 'completar-cadastro',
    canActivate: [logadoGuard],
    loadComponent: () => import('./paginas/completar-cadastro').then((m) => m.CompletarCadastroPage),
  },
  { path: 'aguardando', canActivate: [logadoGuard], loadComponent: () => import('./paginas/aguardando').then((m) => m.AguardandoPage) },
  // Fora do visitaGuard: abre também para quem ainda não completou o cadastro
  { path: 'privacidade', loadComponent: () => import('./paginas/privacidade').then((m) => m.PrivacidadePage) },
  {
    path: '',
    canActivate: [visitaGuard],
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./paginas/inicio').then((m) => m.InicioPage) },
      { path: 'arvore', pathMatch: 'full', loadComponent: () => import('./paginas/arvore').then((m) => m.ArvorePage) },
      { path: 'familia', loadComponent: () => import('./paginas/familia').then((m) => m.FamiliaPage) },
      { path: 'linha-do-tempo', loadComponent: () => import('./paginas/linha-do-tempo').then((m) => m.LinhaDoTempoPage) },
      { path: 'memorias', loadComponent: () => import('./paginas/memorias').then((m) => m.MemoriasPage) },
      { path: 'videos', loadComponent: () => import('./paginas/videos').then((m) => m.VideosPage) },
      { path: 'parentesco', loadComponent: () => import('./paginas/parentesco').then((m) => m.ParentescoPage) },
      { path: 'arvore/:id', loadComponent: () => import('./paginas/arvore').then((m) => m.ArvorePage) },
      { path: 'pessoa/:id', loadComponent: () => import('./paginas/pessoa-detalhe').then((m) => m.PessoaDetalhePage) },
      {
        path: 'pessoa/:id/adicionar',
        canActivate: [aprovadoGuard],
        data: { modo: 'adicionar' },
        loadComponent: () => import('./paginas/pessoa-form').then((m) => m.PessoaFormPage),
      },
      {
        path: 'pessoa/:id/editar',
        canActivate: [aprovadoGuard],
        data: { modo: 'editar' },
        loadComponent: () => import('./paginas/pessoa-form').then((m) => m.PessoaFormPage),
      },
      {
        path: 'nova-pessoa',
        canActivate: [aprovadoGuard],
        data: { modo: 'nova' },
        loadComponent: () => import('./paginas/pessoa-form').then((m) => m.PessoaFormPage),
      },
      { path: 'pessoa/:id/vinculo', canActivate: [aprovadoGuard], loadComponent: () => import('./paginas/vinculo-form').then((m) => m.VinculoFormPage) },
      {
        path: 'pessoa/:id/corrigir',
        canActivate: [aprovadoGuard],
        loadComponent: () => import('./paginas/corrigir-vinculos').then((m) => m.CorrigirVinculosPage),
      },
      {
        path: 'minhas-solicitacoes',
        canActivate: [aprovadoGuard],
        loadComponent: () => import('./paginas/minhas-solicitacoes').then((m) => m.MinhasSolicitacoesPage),
      },
      {
        path: 'admin',
        canActivate: [aprovadoGuard, adminGuard],
        loadComponent: () => import('./paginas/admin').then((m) => m.AdminPage),
      },
      {
        path: 'uniao/:id',
        canActivate: [aprovadoGuard, adminGuard],
        loadComponent: () => import('./paginas/uniao-form').then((m) => m.UniaoFormPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
