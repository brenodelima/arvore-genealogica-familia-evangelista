import { DatePipe } from '@angular/common';
import { Component, OnDestroy, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { BuscaPessoaComponent } from '../componentes/busca-pessoa';
import { CartaoPessoaComponent } from '../componentes/cartao-pessoa';
import { EnquadrarFotoComponent } from '../componentes/enquadrar-foto';
import { CacheFotos, FotoComponent } from '../componentes/foto';
import { ApiService } from '../core/api.service';
import { PessoaDetalhe, PessoaResumo, UniaoNo, Video } from '../core/models';
import { AuthService } from '../core/auth.service';
import { SessaoService } from '../core/sessao.service';
import { anos, idade, iniciais, mensagemDeErro, periodo, rotuloMotivoFim, rotuloSexo, rotuloUniao, textoIdade } from '../core/util';

/** Tudo sobre um familiar: fotos, dados, pais, relacionamentos com os filhos de cada um e irmãos. */
@Component({
  selector: 'app-pessoa-detalhe',
  imports: [DatePipe, FormsModule, RouterLink, BuscaPessoaComponent, CartaoPessoaComponent, FotoComponent, EnquadrarFotoComponent],
  template: `
    @if (erro()) { <p class="erro">{{ erro() }}</p> }
    @if (mensagem()) { <p class="sucesso">{{ mensagem() }}</p> }

    @if (detalhe(); as d) {
      @let p = d.pessoa;
      <div class="cabecalho">
        <div>
          <h1>{{ p.nomeCompleto }} @if (p.apelido) { <small>"{{ p.apelido }}"</small> }</h1>
          <span class="anos">{{ anos(p) }}@if (textoIdade(p); as i) { · {{ i }} }</span>
        </div>
        <div class="acoes">
          <a class="btn pequeno" [routerLink]="['/arvore', p.id]">Ver na árvore</a>
          <a class="btn secundario pequeno" [routerLink]="['/parentesco']" [queryParams]="{ a: p.id }">Descobrir parentesco</a>
          @if (sessao.podeEditar()) {
            <a class="btn secundario pequeno" [routerLink]="['/pessoa', p.id, 'adicionar']">+ Adicionar familiar</a>
            <a class="btn secundario pequeno" [routerLink]="['/pessoa', p.id, 'vinculo']">Ligar a alguém já cadastrado</a>
            <a class="btn secundario pequeno" [routerLink]="['/pessoa', p.id, 'corrigir']">Corrigir vínculos</a>
            <a class="btn secundario pequeno" [routerLink]="['/pessoa', p.id, 'editar']">
              {{ sessao.admin() ? 'Editar dados' : 'Sugerir informações / correções' }}
            </a>
          } @else if (!sessao.logado()) {
            <button class="btn secundario pequeno" (click)="auth.entrar()">Entrar para sugerir informações ou fotos</button>
          }
          @if (sessao.admin()) {
            <button class="btn perigo pequeno" (click)="excluirPessoa()">Excluir</button>
          } @else if (sessao.podeEditar()) {
            <button class="btn perigo pequeno" (click)="pedirExclusao()">Pedir exclusão</button>
          }
        </div>
      </div>

      <div class="grade">
        <section class="painel">
          <h2>Fotos</h2>
          <div class="fotos">
            @for (f of d.fotos; track f.id) {
              <figure>
                <app-foto class="foto" [fotoId]="f.id" [iniciais]="iniciaisDe(p)" [alt]="f.legenda || p.nomeCompleto" />
                <figcaption>
                  @if (f.legenda) { {{ f.legenda }} }
                  @if (!f.aprovada) { <span class="chip pendente">aguardando aprovação</span> }
                </figcaption>
                <div class="acoes">
                  @if (sessao.admin() && !f.aprovada) {
                    <button class="btn pequeno" (click)="aprovarFoto(f.id)">Aprovar</button>
                  }
                  @if (sessao.admin() || !f.aprovada) {
                    <button class="btn perigo pequeno" (click)="excluirFoto(f.id)">Remover</button>
                  }
                  @if (sessao.podeEditar() && movendoFoto() !== f.id) {
                    <button class="btn secundario pequeno" (click)="comecarMoverFoto(f.id)" title="A foto foi posta na pessoa errada">É de outra pessoa</button>
                  }
                </div>
                @if (movendoFoto() === f.id) {
                  <div class="mover-foto">
                    <span>De quem é esta foto?</span>
                    <app-busca-pessoa [(selecionada)]="destinoFoto" placeholder="Digite o nome…" [excluir]="[p.id]" />
                    <div class="acoes">
                      <button class="btn pequeno" [disabled]="!destinoFoto()" (click)="moverFoto(f.id)">
                        {{ sessao.admin() ? 'Mover' : 'Pedir para mover' }}
                      </button>
                      <button class="btn secundario pequeno" (click)="movendoFoto.set(null)">Cancelar</button>
                    </div>
                  </div>
                }
              </figure>
            } @empty {
              <p class="vazio">Nenhuma foto ainda.</p>
            }
          </div>
          @if (!sessao.podeEditar()) {
          } @else if (d.fotosRestantes > 0) {
            <form class="envio" (ngSubmit)="enviarFoto()">
              <h3>Enviar foto ({{ d.fotosRestantes }} {{ d.fotosRestantes === 1 ? 'restante' : 'restantes' }})</h3>
              @if (previa(); as u) {
                <div class="previa">
                  <img [src]="u" alt="Foto enquadrada" />
                  <div class="previa-acoes">
                    <span class="dica">Assim a foto vai ficar.</span>
                    <button type="button" class="btn secundario pequeno" (click)="enquadrando.set(true)">✂ Reenquadrar</button>
                    <label class="btn secundario pequeno trocar">Trocar foto
                      <input type="file" accept="image/jpeg,image/png,image/webp" (change)="escolherArquivo($event)" hidden />
                    </label>
                  </div>
                </div>
              } @else {
                <input type="file" accept="image/jpeg,image/png,image/webp" (change)="escolherArquivo($event)" />
                <span class="dica">Depois de escolher, você ajusta o enquadramento.</span>
              }
              <input name="legenda" [(ngModel)]="legenda" placeholder="Legenda (opcional), ex.: casamento em 1965" maxlength="300" />
              <button class="btn pequeno" type="submit" [disabled]="!arquivo() || enviandoFoto()">
                {{ enviandoFoto() ? 'Enviando…' : 'Enviar foto' }}
              </button>
              @if (!sessao.admin()) { <span class="dica">A foto aparece para todos depois que o administrador aprovar.</span> }
            </form>
          } @else {
            <p class="dica">Limite de 2 fotos atingido.</p>
          }
        </section>

        <section class="painel">
          <h2>Dados</h2>
          <dl>
            <dt>Sexo</dt><dd>{{ rotuloSexo(p.sexo) }}</dd>
            <dt>Nascimento</dt>
            <dd>{{ p.dataNascimento ? (p.dataNascimento | date: 'dd/MM/yyyy') : 'não informado' }}
              @if (p.localNascimento) { — {{ p.localNascimento }} }</dd>
            @if (idade(p) !== null) {
              <dt>{{ p.falecido ? 'Idade ao falecer' : 'Idade' }}</dt>
              <dd>{{ idade(p) === 0 ? 'menos de 1 ano' : idade(p) === 1 ? '1 ano' : idade(p) + ' anos' }}</dd>
            }
            @if (p.falecido) {
              <dt>Falecimento</dt>
              <dd>{{ p.dataFalecimento ? (p.dataFalecimento | date: 'dd/MM/yyyy') : 'data não informada' }}
                @if (p.localFalecimento) { — {{ p.localFalecimento }} }</dd>
            }
            @if (p.telefone) { <dt>Telefone</dt><dd>{{ p.telefone }}</dd> }
          </dl>
          @if (p.biografia) {
            <h3>História</h3>
            <p class="bio">{{ p.biografia }}</p>
          }
        </section>
      </div>

      <section class="painel">
        <h2>Pais</h2>
        <div class="pessoas">
          @if (d.pai) {
            <div><small>Pai</small><app-cartao-pessoa [pessoa]="d.pai" (selecionar)="abrir($event)" /></div>
          } @else {
            @if (sessao.podeEditar()) {
              <a class="faltando" [routerLink]="['/pessoa', p.id, 'adicionar']" [queryParams]="{ relacao: 'PAI' }">+ informar o pai</a>
            } @else { <span class="vazio">Pai não informado</span> }
          }
          @if (d.mae) {
            <div><small>Mãe</small><app-cartao-pessoa [pessoa]="d.mae" (selecionar)="abrir($event)" /></div>
          } @else {
            @if (sessao.podeEditar()) {
              <a class="faltando" [routerLink]="['/pessoa', p.id, 'adicionar']" [queryParams]="{ relacao: 'MAE' }">+ informar a mãe</a>
            } @else { <span class="vazio">Mãe não informada</span> }
          }
        </div>
      </section>

      <section class="painel">
        <h2>Relacionamentos e filhos</h2>
        @for (u of d.unioes; track $index) {
          <div class="uniao">
            <div class="uniao-topo">
              <span class="coracao">♥</span>
              @if (u.parceiro) {
                <app-cartao-pessoa [pessoa]="u.parceiro" [pequeno]="true" (selecionar)="abrir($event)" />
              } @else {
                <i class="vazio">Outro genitor não informado</i>
              }
              <span class="rotulo">
                <b>{{ u.parceiro ? rotuloUniao(u.tipo) : 'Filhos' }}</b>
                @if (periodo(u.dataInicio, u.dataFim)) { · {{ periodo(u.dataInicio, u.dataFim) }} }
                @if (u.motivoFim) { ({{ rotuloMotivoFim(u.motivoFim) }}) }
                @if (u.observacao) { <br /><small>{{ u.observacao }}</small> }
              </span>
              <span class="acoes direita">
                @if (u.parceiro && sessao.podeEditar()) {
                  <a class="btn secundario pequeno" [routerLink]="['/pessoa', p.id, 'adicionar']"
                    [queryParams]="{ relacao: 'FILHO', outro: u.parceiro.id }">+ filho(a) deste relacionamento</a>
                }
                @if (sessao.admin() && u.uniaoId) {
                  <a class="btn secundario pequeno" [routerLink]="['/uniao', u.uniaoId]">Editar</a>
                  <button class="btn perigo pequeno" (click)="excluirUniao(u)">Excluir</button>
                }
                @if (sessao.admin() && !u.uniaoId && u.parceiro) {
                  <a class="btn secundario pequeno" [routerLink]="['/pessoa', p.id, 'vinculo']"
                    [queryParams]="{ tipo: 'PARCEIRO_DE', com: u.parceiro.id }">Cadastrar relacionamento</a>
                }
              </span>
            </div>
            <div class="pessoas filhos">
              @for (f of u.filhos; track f.pessoa.id) {
                <app-cartao-pessoa [pessoa]="f.pessoa" [pequeno]="true" (selecionar)="abrir($event)" />
              } @empty {
                <span class="vazio">Sem filhos cadastrados.</span>
              }
            </div>
          </div>
        } @empty {
          <p class="vazio">Nenhum relacionamento cadastrado.</p>
        }
        @if (sessao.podeEditar()) {
          <a class="btn secundario pequeno" [routerLink]="['/pessoa', p.id, 'adicionar']" [queryParams]="{ relacao: 'PARCEIRO' }">
            + Novo relacionamento (cônjuge, companheiro(a), namorado(a)…)
          </a>
        }
      </section>

      @if (d.irmaos.length) {
        <section class="painel">
          <h2>Irmãos</h2>
          <div class="pessoas">
            @for (i of d.irmaos; track i.pessoa.id) {
              <div>
                <small>{{ i.meioIrmao ? (i.pessoa.sexo === 'FEMININO' ? 'meia-irmã' : 'meio-irmão') : (i.pessoa.sexo === 'FEMININO' ? 'irmã' : 'irmão') }}</small>
                <app-cartao-pessoa [pessoa]="i.pessoa" [pequeno]="true" (selecionar)="abrir($event)" />
              </div>
            }
          </div>
        </section>
      }

      @if (videos().length) {
        <section class="painel">
          <h2>Vídeos</h2>
          <div class="videos">
            @for (v of videos(); track v.id) {
              <a class="video" [routerLink]="['/videos']" [queryParams]="{ v: v.id }">
                <span class="capa-video">
                  <img [src]="'https://i.ytimg.com/vi/' + v.youtubeId + '/mqdefault.jpg'" [alt]="v.titulo" loading="lazy" />
                  <span class="play">▶</span>
                </span>
                <b>{{ v.titulo }}</b>
              </a>
            }
          </div>
        </section>
      }
    } @else if (!erro()) {
      <p class="vazio">Carregando…</p>
    }

    @if (enquadrando() && original(); as o) {
      <app-enquadrar-foto [arquivo]="o" (concluido)="aoEnquadrar($event)" (cancelar)="cancelarEnquadramento()" />
    }
  `,
  styles: `
    .videos { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px; }
    .video { display: flex; flex-direction: column; gap: 6px; text-decoration: none; color: var(--texto); font-size: .86rem; }
    .capa-video { position: relative; aspect-ratio: 16 / 9; border-radius: 12px; overflow: hidden; background: var(--marinho); }
    .capa-video img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .3s; }
    .video:hover .capa-video img { transform: scale(1.05); }
    .capa-video .play {
      position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 42px; height: 42px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center; padding-left: 3px;
      background: rgba(255,255,255,.92); color: #a87a2c; font-size: 1rem; box-shadow: 0 4px 14px rgba(0,0,0,.3);
    }
    .cabecalho { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
    .cabecalho h1 { margin: 0; } .cabecalho small { color: var(--cinza); font-weight: 400; }
    .anos { color: var(--cinza); }
    .grade { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(280px, 1fr); gap: 16px; margin-bottom: 16px; }
    .grade .painel + .painel { margin-top: 0; }
    @media (max-width: 800px) { .grade { grid-template-columns: 1fr; } }
    h2 { margin-top: 0; }
    .fotos { display: flex; gap: 16px; flex-wrap: wrap; }
    figure { margin: 0; width: 220px; }
    .mover-foto { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; padding: 8px; border-radius: 10px; background: var(--ouro-suave); font-size: .85rem; }
    .foto { width: 220px; height: 260px; border-radius: 10px; font-size: 2.5rem; }
    figcaption { font-size: .85rem; color: var(--cinza); margin: 6px 0; }
    .envio { display: grid; gap: 8px; margin-top: 16px; max-width: 460px; }
    .envio h3 { margin: 0; }
    .previa { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; }
    .previa img { width: 110px; height: 132px; object-fit: cover; border-radius: 10px; box-shadow: 0 0 0 2px var(--ouro-claro), var(--sombra); }
    .previa-acoes { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
    .trocar { cursor: pointer; }
    .dica { font-size: .82rem; color: var(--cinza); }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: 6px 14px; margin: 0; }
    dt { font-weight: 600; color: var(--cinza); }
    dd { margin: 0; }
    .bio { white-space: pre-line; }
    .pessoas { display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-end; }
    .pessoas small { display: block; color: var(--cinza); margin-bottom: 2px; }
    .faltando { padding: 18px 20px; border: 1px dashed var(--borda); border-radius: 9px; text-decoration: none; }
    .uniao { border: 1px solid var(--borda); border-radius: 10px; padding: 12px; margin-bottom: 12px; }
    .uniao-topo { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .coracao { color: var(--rosa); font-size: 1.3rem; }
    .rotulo { font-size: .88rem; }
    .direita { margin-left: auto; }
    .filhos { margin: 12px 0 0 34px; padding-left: 12px; border-left: 2px solid var(--borda); }
  `,
})
export class PessoaDetalhePage implements OnDestroy {
  private api = inject(ApiService);
  private router = inject(Router);
  private cacheFotos = inject(CacheFotos);
  protected sessao = inject(SessaoService);
  protected auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly detalhe = signal<PessoaDetalhe | null>(null);
  /** Vídeos da família em que esta pessoa aparece. */
  protected readonly videos = signal<Video[]>([]);
  protected readonly erro = signal<string | null>(null);
  protected readonly mensagem = signal<string | null>(null);
  /** Foto escolhida (como veio) e a versão enquadrada, que é a enviada. */
  protected readonly original = signal<File | null>(null);
  protected readonly arquivo = signal<File | null>(null);
  protected readonly previa = signal<string | null>(null);
  protected readonly enquadrando = signal(false);
  protected readonly enviandoFoto = signal(false);
  protected legenda = '';

  protected readonly anos = anos;
  protected readonly idade = idade;
  protected readonly textoIdade = textoIdade;
  protected readonly periodo = periodo;
  protected readonly rotuloUniao = rotuloUniao;
  protected readonly rotuloMotivoFim = rotuloMotivoFim;
  protected readonly rotuloSexo = rotuloSexo;
  protected readonly pessoaId = computed(() => +this.id());

  constructor() {
    effect(() => {
      const id = this.pessoaId();
      untracked(() => {
        this.mensagem.set(null);
        this.carregar(id);
      });
    });
  }

  protected iniciaisDe(p: { nomeCompleto: string }): string {
    return iniciais(p as PessoaResumo);
  }

  protected abrir(p: PessoaResumo): void {
    this.router.navigate(['/pessoa', p.id]);
  }

  protected escolherArquivo(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const arquivo = campo.files?.[0] ?? null;
    campo.value = ''; // permite escolher o mesmo arquivo de novo
    if (!arquivo) return;
    if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type)) {
      this.erro.set('Escolha uma foto JPG, PNG ou WEBP.');
      return;
    }
    // A foto é regravada no enquadramento (fica bem menor), então aceita originais grandes de celular
    if (arquivo.size > 30 * 1024 * 1024) {
      this.erro.set('A foto deve ter no máximo 30 MB.');
      return;
    }
    this.erro.set(null);
    this.original.set(arquivo);
    this.enquadrando.set(true);
  }

  protected aoEnquadrar(recorte: File): void {
    this.arquivo.set(recorte);
    this.trocarPrevia(URL.createObjectURL(recorte));
    this.enquadrando.set(false);
  }

  protected cancelarEnquadramento(): void {
    this.enquadrando.set(false);
    // Cancelou logo ao escolher: descarta; se já havia um enquadramento, mantém o anterior
    if (!this.arquivo()) this.original.set(null);
  }

  private trocarPrevia(url: string | null): void {
    const antiga = this.previa();
    if (antiga) URL.revokeObjectURL(antiga);
    this.previa.set(url);
  }

  ngOnDestroy(): void {
    this.trocarPrevia(null);
  }

  protected enviarFoto(): void {
    const arquivo = this.arquivo();
    if (!arquivo) return;
    this.enviandoFoto.set(true);
    this.api.enviarFoto(this.pessoaId(), arquivo, this.legenda).subscribe({
      next: (f) => {
        this.enviandoFoto.set(false);
        this.arquivo.set(null);
        this.original.set(null);
        this.trocarPrevia(null);
        this.legenda = '';
        this.mensagem.set(f.aprovada ? 'Foto adicionada.' : 'Foto enviada! Ela aparece para todos depois da aprovação.');
        this.carregar(this.pessoaId());
      },
      error: (e) => {
        this.enviandoFoto.set(false);
        this.erro.set(mensagemDeErro(e));
      },
    });
  }

  protected aprovarFoto(id: number): void {
    this.api.aprovarFoto(id).subscribe({
      next: () => {
        this.sessao.atualizarPendencias();
        this.carregar(this.pessoaId());
      },
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }

  /** Foto posta na pessoa errada: o administrador move na hora; o membro pede. */
  protected readonly movendoFoto = signal<number | null>(null);
  protected readonly destinoFoto = signal<PessoaResumo | null>(null);

  protected comecarMoverFoto(id: number): void {
    this.destinoFoto.set(null);
    this.movendoFoto.set(id);
  }

  protected moverFoto(fotoId: number): void {
    const destino = this.destinoFoto();
    const d = this.detalhe();
    if (!destino || !d) return;
    this.erro.set(null);
    this.api.solicitar('CORRECAO_VINCULO', { operacao: 'MOVER_FOTO', fotoId, outroId: destino.id }, null).subscribe({
      next: (s) => {
        this.movendoFoto.set(null);
        this.mensagem.set(
          s.status === 'APROVADA'
            ? `Foto movida para ${destino.nomeCompleto}.`
            : `Pedido enviado ao administrador: ${s.resumo}.`,
        );
        this.carregar(d.pessoa.id);
      },
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }

  protected excluirFoto(id: number): void {
    if (!confirm('Remover esta foto?')) return;
    this.api.excluirFoto(id).subscribe({
      next: () => {
        this.cacheFotos.esquecer(id);
        this.sessao.atualizarPendencias();
        this.carregar(this.pessoaId());
      },
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }

  protected excluirUniao(u: UniaoNo): void {
    if (!u.uniaoId || !confirm(`Excluir o relacionamento com ${u.parceiro?.nomeCompleto}? Os filhos continuam ligados aos pais.`)) return;
    this.api.excluirUniao(u.uniaoId).subscribe({
      next: () => this.carregar(this.pessoaId()),
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }

  protected excluirPessoa(): void {
    const d = this.detalhe();
    if (!d) return;
    const aviso =
      `Excluir ${d.pessoa.nomeCompleto} da árvore?\n\n` +
      'Os filhos dele(a) ficam sem esse pai/mãe, e os relacionamentos e fotos são apagados. Não dá para desfazer.';
    if (!confirm(aviso)) return;
    this.api.excluirPessoa(d.pessoa.id).subscribe({
      next: () => this.router.navigate(['/']),
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }

  /** Membro não exclui: o pedido vai para o administrador aprovar. */
  protected pedirExclusao(): void {
    const d = this.detalhe();
    if (!d) return;
    const motivo = prompt(
      `Pedir ao administrador para excluir ${d.pessoa.nomeCompleto} da árvore?\n\nConte o motivo (ex.: cadastrado em duplicidade):`,
    );
    if (motivo === null) return;
    this.api.solicitar('EXCLUSAO_PESSOA', { pessoaId: d.pessoa.id }, motivo.trim() || null).subscribe({
      next: () => this.mensagem.set('Pedido de exclusão enviado. O administrador decide; acompanhe em Minhas Solicitações.'),
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
  }

  private carregar(id: number): void {
    this.erro.set(null);
    this.api.detalhe(id).subscribe({
      next: (d) => this.detalhe.set(d),
      error: (e) => this.erro.set(mensagemDeErro(e)),
    });
    this.api.videos(id).subscribe({ next: (v) => this.videos.set(v), error: () => this.videos.set([]) });
  }
}
