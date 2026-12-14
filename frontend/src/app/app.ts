import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { BuscaPessoaComponent } from './componentes/busca-pessoa';
import { FotoComponent } from './componentes/foto';
import { IconeComponent } from './componentes/icone';
import { LogoArvoreComponent } from './componentes/ilustracoes';
import { AuthService } from './core/auth.service';
import { PessoaResumo } from './core/models';
import { RegistroAcessosService } from './core/registro-acessos.service';
import { SessaoService } from './core/sessao.service';

interface ItemMenu {
  rotulo: string;
  icone: string;
  link: string | (string | number)[];
  exato?: boolean;
  selo?: number;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BuscaPessoaComponent, FotoComponent, IconeComponent,
    LogoArvoreComponent],
  template: `
    <div class="layout" [class.menu-aberto]="menuAberto()">
      <aside class="lateral">
        <button class="fechar-menu" (click)="menuAberto.set(false)" aria-label="Fechar menu">
          <app-icone nome="fechar" />
        </button>
        <a routerLink="/" class="marca">
          <app-logo-arvore [tamanho]="118" />
          <span class="nome-familia">Família<br />Evangelista</span>
          <span class="lema">Nossa história, nossas raízes,<br />nosso legado!</span>
        </a>

        @if (navegar()) {
          <nav>
            @for (item of menu(); track item.rotulo) {
              <a [routerLink]="item.link" routerLinkActive="ativo" [routerLinkActiveOptions]="{ exact: !!item.exato }">
                <app-icone [nome]="item.icone" [tamanho]="19" />
                <span>{{ item.rotulo }}</span>
                @if (item.selo) { <span class="selo">{{ item.selo }}</span> }
              </a>
            }
          </nav>
        } @else {
          <div class="flex"></div>
        }

        <blockquote>
          “Uma família unida é a maior herança que podemos deixar.”
        </blockquote>
        <div class="cena"><img src="campo-preto-pequena.jpg" alt="Campo Preto, Arneiroz" /><span>Campo Preto · Arneiroz</span></div>
      </aside>
      <div class="sombra-menu" (click)="menuAberto.set(false)"></div>

      <div class="principal">
        <header class="topo">
          <button class="abrir-menu" (click)="menuAberto.set(true)" aria-label="Abrir menu">
            <app-icone nome="menu" [tamanho]="22" />
          </button>
          @if (navegar()) {
            <div class="busca-topo">
              <app-icone nome="busca" [tamanho]="18" class="lupa" />
              <app-busca-pessoa placeholder="Pesquisar familiar…" [limparAoEscolher]="true"
                (selecionadaChange)="abrirPessoa($event)" />
            </div>
          }
          <div class="direita">
            @if (sessao.admin()) {
              <a class="sino" routerLink="/admin" [title]="sessao.totalPendencias() + ' pendência(s) para analisar'">
                <app-icone nome="sino" [tamanho]="21" />
                @if (sessao.totalPendencias() > 0) { <span class="ponto">{{ sessao.totalPendencias() }}</span> }
              </a>
            }
            @if (!sessao.logado()) {
              <button class="btn pequeno entrar" (click)="auth.entrar()">
                <app-icone nome="entrar" [tamanho]="17" /> <span>Entrar</span>
              </button>
            } @else {
            <div class="usuario">
              <button class="perfil" (click)="contaAberta.set(!contaAberta())" (blur)="fecharConta()">
                <app-foto class="avatar" [fotoId]="sessao.usuario()?.pessoaFotoId ?? null" [iniciais]="iniciaisUsuario()" />
                <span class="nome">{{ primeiroNome() }}</span>
                <app-icone nome="baixo" [tamanho]="16" />
              </button>
              @if (contaAberta()) {
                <div class="menu-conta">
                  <div class="quem">
                    <b>{{ sessao.usuario()?.nomeCompleto || 'Minha conta' }}</b>
                    <small>{{ auth.usuario }}</small>
                  </div>
                  @if (sessao.usuario()?.pessoaId; as minhaPessoa) {
                    <a [routerLink]="['/pessoa', minhaPessoa]" (mousedown)="$event.preventDefault()">
                      <app-icone nome="arvore" [tamanho]="17" /> Eu na árvore
                    </a>
                  }
                  <button (mousedown)="auth.minhaConta()"><app-icone nome="conta" [tamanho]="17" /> Minha conta e senha</button>
                  <button (mousedown)="auth.sair()"><app-icone nome="sair" [tamanho]="17" /> Sair</button>
                </div>
              }
            </div>
            }
          </div>
        </header>
        <main>
          <router-outlet />
        </main>
        <footer class="rodape">
          Este site registra os acessos (IP, local aproximado e aparelho) para segurança e estatística.
          <a routerLink="/privacidade">Saiba mais</a>
        </footer>
      </div>
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 264px 1fr; min-height: 100vh; }

    /* ---------- menu lateral */
    .lateral {
      position: sticky; top: 0; height: 100vh; overflow-y: auto; overflow-x: hidden;
      display: flex; flex-direction: column;
      background: radial-gradient(120% 60% at 50% 0%, #1d3157 0%, var(--marinho) 45%, var(--marinho-escuro) 100%);
      color: #d6dceb; scrollbar-width: thin; scrollbar-color: #2b4068 transparent;
    }
    .marca { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 26px 18px 18px; text-decoration: none; }
    .nome-familia {
      font-family: var(--serifa); font-weight: 700; font-size: 1.55rem; line-height: 1.12; margin-top: 6px;
      background: var(--ouro-gradiente); -webkit-background-clip: text; background-clip: text; color: transparent;
    }
    .lema { margin-top: 8px; font-family: var(--serifa); font-style: italic; font-size: .8rem; color: #b9c3d8; line-height: 1.4; }
    nav { display: flex; flex-direction: column; gap: 3px; padding: 10px 14px; flex: 1; }
    nav a {
      display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 12px;
      color: #cdd5e6; text-decoration: none; font-size: .93rem; transition: background .15s, color .15s;
    }
    nav a:hover { background: rgba(255,255,255,.07); color: #fff; }
    nav a.ativo { background: var(--ouro-gradiente); color: var(--marinho); font-weight: 600; box-shadow: 0 4px 14px rgba(201,150,59,.35); }
    .selo { margin-left: auto; min-width: 20px; padding: 0 6px; border-radius: 10px; background: #e5484d; color: #fff; font-size: .72rem; font-weight: 700; text-align: center; line-height: 20px; }
    .flex { flex: 1; }
    blockquote {
      margin: 12px 22px 0; padding: 14px 0 0; border-top: 1px solid rgba(243,212,138,.2);
      font-family: var(--serifa); font-style: italic; font-size: .84rem; line-height: 1.5; color: #c9d0e0; text-align: center;
    }
    .cena { position: relative; height: 190px; flex-shrink: 0; margin-top: 10px; }
    .cena img { width: 100%; height: 100%; object-fit: cover; object-position: center top; display: block; }
    .cena::before { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, var(--marinho-escuro) 0%, rgba(12,24,45,0) 28%, rgba(12,24,45,0) 70%, rgba(12,24,45,.55) 100%); }
    .cena span { position: absolute; left: 0; right: 0; bottom: 10px; text-align: center; font-family: var(--serifa); font-style: italic; font-size: .78rem; color: #f3e3bd; text-shadow: 0 1px 6px rgba(0,0,0,.6); }
    .fechar-menu { display: none; }

    /* ---------- barra superior */
    .principal { min-width: 0; display: flex; flex-direction: column; }
    .topo {
      position: sticky; top: 0; z-index: 30; display: flex; align-items: center; gap: 18px;
      padding: 14px 32px; background: rgba(247,244,238,.88); backdrop-filter: blur(10px);
      border-bottom: 1px solid rgba(236,230,218,.7);
    }
    .abrir-menu { display: none; background: none; border: none; color: var(--marinho); padding: 4px; }
    .busca-topo { position: relative; flex: 1; max-width: 520px; }
    .busca-topo .lupa { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: #9aa1ad; z-index: 1; pointer-events: none; }
    .direita { display: flex; align-items: center; gap: 18px; margin-left: auto; }
    .sino { position: relative; display: flex; padding: 9px; border-radius: 50%; color: var(--marinho); background: #fff; box-shadow: var(--sombra); }
    .sino .ponto {
      position: absolute; top: -3px; right: -3px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px;
      background: #e5484d; color: #fff; font-size: .68rem; font-weight: 700; line-height: 18px; text-align: center; border: 2px solid var(--creme);
    }
    .usuario { position: relative; }
    .entrar { display: inline-flex; align-items: center; gap: 7px; }
    .perfil { display: flex; align-items: center; gap: 10px; background: none; border: none; padding: 4px; color: var(--marinho); font-weight: 600; }
    .avatar { width: 40px; height: 40px; border-radius: 50%; border: 2px solid var(--ouro-claro); font-size: .85rem; }
    .perfil .nome { max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .menu-conta {
      position: absolute; right: 0; top: calc(100% + 8px); width: 250px; padding: 6px; z-index: 40;
      background: #fff; border: 1px solid var(--borda); border-radius: 14px; box-shadow: var(--sombra-forte);
    }
    .menu-conta .quem { display: flex; flex-direction: column; padding: 10px 12px; border-bottom: 1px solid var(--borda); margin-bottom: 4px; }
    .menu-conta .quem small { color: var(--cinza); overflow: hidden; text-overflow: ellipsis; }
    .menu-conta a, .menu-conta button {
      display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 12px; border-radius: 9px;
      background: none; border: none; color: var(--texto); text-decoration: none; font-size: .9rem; text-align: left;
    }
    .menu-conta a:hover, .menu-conta button:hover { background: var(--ouro-suave); }
    main { flex: 1; padding: 28px 32px 48px; max-width: 1480px; width: 100%; margin: 0 auto; }
    .rodape { padding: 14px 32px 18px; border-top: 1px solid var(--borda); text-align: center; font-size: .8rem; color: var(--cinza); }
    .sombra-menu { display: none; }

    /* ---------- celular e tablet: menu vira gaveta */
    @media (max-width: 980px) {
      .layout { grid-template-columns: 1fr; }
      .lateral {
        position: fixed; z-index: 60; left: 0; top: 0; width: 280px; transform: translateX(-100%);
        transition: transform .25s ease; box-shadow: var(--sombra-forte);
      }
      .menu-aberto .lateral { transform: none; }
      .menu-aberto .sombra-menu { display: block; position: fixed; inset: 0; z-index: 55; background: rgba(12,24,45,.45); }
      .fechar-menu { display: flex; position: absolute; right: 10px; top: 10px; background: none; border: none; color: #cdd5e6; padding: 6px; }
      .abrir-menu { display: flex; }
      .topo { padding: 10px 14px; gap: 10px; }
      .perfil .nome, .perfil app-icone { display: none; }
      .avatar { width: 36px; height: 36px; }
      .direita { gap: 10px; }
      main { padding: 18px 14px 40px; }
      .rodape { padding: 12px 14px 16px; }
    }
  `,
})
export class App implements OnInit {
  protected auth = inject(AuthService);
  protected sessao = inject(SessaoService);
  private router = inject(Router);

  protected readonly menuAberto = signal(false);
  protected readonly contaAberta = signal(false);

  /** Menu e busca: para visitantes e usuários; some só enquanto o cadastro não foi preenchido. */
  protected readonly navegar = computed(() => this.sessao.usuario()?.status !== 'CADASTRO_INCOMPLETO');
  protected readonly primeiroNome = computed(() => {
    const nome = this.sessao.usuario()?.nomeCompleto;
    return nome ? nome.trim().split(/\s+/)[0] : this.auth.usuario;
  });
  protected readonly iniciaisUsuario = computed(() => {
    const partes = (this.sessao.usuario()?.nomeCompleto ?? this.auth.usuario).trim().split(/\s+/);
    return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
  });

  protected readonly menu = computed<ItemMenu[]>(() => {
    const editar = this.sessao.podeEditar();
    const itens: ItemMenu[] = [
      { rotulo: 'Início', icone: 'inicio', link: '/', exato: true },
      { rotulo: 'Nossa Árvore', icone: 'arvore', link: '/arvore' },
      { rotulo: 'Família', icone: 'familia', link: '/familia' },
      ...(editar ? [{ rotulo: 'Adicionar Familiar', icone: 'adicionar', link: '/nova-pessoa' }] : []),
      { rotulo: 'Linha do Tempo', icone: 'linha', link: '/linha-do-tempo' },
      { rotulo: 'Memórias', icone: 'memorias', link: '/memorias' },
      { rotulo: 'Vídeos da Família', icone: 'video', link: '/videos' },
      { rotulo: 'Descobrir Parentesco', icone: 'parentesco', link: '/parentesco' },
      ...(editar ? [{ rotulo: 'Minhas Solicitações', icone: 'solicitacoes', link: '/minhas-solicitacoes' }] : []),
    ];
    if (this.sessao.admin()) {
      itens.push({ rotulo: 'Administração', icone: 'admin', link: '/admin', selo: this.sessao.totalPendencias() });
    }
    return itens;
  });

  constructor() {
    inject(RegistroAcessosService).iniciar();
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => {
        this.menuAberto.set(false);
        this.contaAberta.set(false);
      });
  }

  ngOnInit(): void {
    this.sessao.carregar().catch(() => {});
  }

  protected abrirPessoa(p: PessoaResumo | null): void {
    if (p) this.router.navigate(['/arvore', p.id]);
  }

  protected fecharConta(): void {
    setTimeout(() => this.contaAberta.set(false), 150);
  }
}
