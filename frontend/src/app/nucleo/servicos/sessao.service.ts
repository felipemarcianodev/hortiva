import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import Keycloak from 'keycloak-js';
import { ArmazenamentoLocal } from './armazenamento-local.service';

/** Último usuário que entrou neste navegador: diz de quem é a cópia local quando não dá para falar com o Keycloak. */
export const CHAVE_DO_USUARIO = 'hortiva-usuario';

const ESPERA_DO_KEYCLOAK_MS = 3_000;
const ESPERA_DO_LOGIN_MS = 10_000;
const ESPERA_ENTRE_TENTATIVAS_MS = 15_000;
const PAPEL_DE_ADMINISTRADOR = 'admin';

export interface Usuario { id: string; nome: string; administrador: boolean }

/**
 * - `conectado`: entrou e tem token.
 * - `copia-local`: sem falar com o Keycloak; o app abre com o que está neste navegador.
 * - `entrar`: o Keycloak responde, mas a sessão terminou.
 * - `bloqueado`: sem Keycloak e sem ninguém que já tenha entrado aqui.
 */
export type EstadoDaSessao = 'iniciando' | 'conectado' | 'copia-local' | 'entrar' | 'bloqueado';

export const CRIAR_KEYCLOAK = new InjectionToken<() => Keycloak>('CRIAR_KEYCLOAK', {
  providedIn: 'root',
  factory: () => () => new Keycloak({ url: `${location.origin}/sso`, realm: 'hortiva', clientId: 'hortiva-web' }),
});

/** Endereço da página, separado para o teste não navegar. */
export const PAGINA = new InjectionToken<{ origem: string; endereco(): string; recarregar(): void }>('PAGINA', {
  providedIn: 'root',
  factory: () => ({ origem: location.origin, endereco: () => location.href, recarregar: () => location.reload() }),
});

/** Login pelo Keycloak (ADR-009). O token fica só na memória e é renovado antes de vencer. */
@Injectable({ providedIn: 'root' })
export class SessaoService {
  private readonly criar = inject(CRIAR_KEYCLOAK);
  private readonly pagina = inject(PAGINA);
  private readonly local = inject(ArmazenamentoLocal);
  private keycloak: Keycloak | null = null;
  private tentativa: Promise<void> | null = null;
  private ultimaTentativa = 0;

  readonly estado = signal<EstadoDaSessao>('iniciando');
  readonly usuario = signal<Usuario | null>(this.lerUsuario());
  readonly administrador = computed(() => this.usuario()?.administrador ?? false);

  constructor() {
    // A rede voltou: a próxima chamada da API já tenta entrar, sem esperar o intervalo.
    globalThis.addEventListener?.('online', () => { this.ultimaTentativa = 0; });
  }

  /** Antes de o app subir: entra em silêncio, vai para o login ou libera a cópia local, já aberta para o usuário certo. */
  async iniciar(): Promise<void> {
    await this.tentar();
    if (this.estado() === 'entrar') {
      this.entrar();
      // A página está saindo para o login: o app não aparece no meio do caminho.
      await new Promise<never>(() => undefined);
    }
    const u = this.usuario();
    if (u) await this.local.abrir(u.id);
  }

  /** Token para a API, renovado se faltar menos de um minuto. Nulo quando não há sessão. */
  async token(): Promise<string | null> {
    if (this.estado() === 'copia-local' && Date.now() - this.ultimaTentativa >= ESPERA_ENTRE_TENTATIVAS_MS) await this.tentar();
    const kc = this.keycloak;
    if (this.estado() !== 'conectado' || !kc) return null;
    try {
      await kc.updateToken(60);
    } catch {
      // O keycloak-js apaga o token quando a renovação é recusada. Numa falha de rede ele continua e vale até vencer; depois,
      // o app segue com a cópia local e tenta de novo, sem dizer que a sessão terminou.
      if (!kc.token) this.estado.set('entrar');
      else if (kc.isTokenExpired()) { this.semKeycloak(); this.ultimaTentativa = Date.now(); return null; }
    }
    return kc.token ?? null;
  }

  /** A API recusou o token. */
  recusado(): void { this.estado.set('entrar'); }

  entrar(): void { this.sair(() => this.instancia().login({ redirectUri: this.pagina.endereco() })); }

  trocarSenha(): void { this.sair(() => this.instancia().login({ action: 'UPDATE_PASSWORD', redirectUri: this.pagina.endereco() })); }

  /** Encerra a sessão. A cópia local fica guardada, mas só volta a abrir para quem entrar de novo com este usuário. */
  encerrar(): void {
    this.sair(() => {
      this.esquecerUsuario();
      return this.instancia().logout({ redirectUri: this.pagina.origem });
    });
  }

  /** Antes de deixar a página, termina de gravar a cópia local. */
  private sair(ir: () => Promise<void>): void {
    void this.local.descarregar().then(async () => {
      // Com o Keycloak fora do ar, sair daqui levaria a uma página de erro.
      if (await this.keycloakResponde()) await ir(); else this.semKeycloak();
    }).catch(() => this.semKeycloak());
  }

  private instancia(): Keycloak { return this.keycloak ??= this.criar(); }

  private tentar(): Promise<void> { return this.tentativa ??= this.entrarEmSilencio().finally(() => { this.tentativa = null; this.ultimaTentativa = Date.now(); }); }

  private async entrarEmSilencio(): Promise<void> {
    if (!await this.keycloakResponde()) return this.semKeycloak();
    // Cada instância do keycloak-js só inicia uma vez.
    const kc = this.keycloak = this.criar();
    let limite: ReturnType<typeof setTimeout> | undefined;
    try {
      const entrou = await Promise.race([
        kc.init({ onLoad: 'check-sso', pkceMethod: 'S256', silentCheckSsoRedirectUri: `${this.pagina.origem}/silent-check-sso.html`, checkLoginIframe: false }),
        new Promise<never>((_, recusar) => { limite = setTimeout(() => recusar(new Error('O login não respondeu a tempo.')), ESPERA_DO_LOGIN_MS); }),
      ]);
      if (!entrou) {
        // A sessão terminou: sem o Keycloak, a cópia local deste aparelho só volta a abrir depois de um novo login.
        this.esquecerUsuario();
        this.estado.set('entrar');
        return;
      }
      this.conectar(kc);
    } catch {
      this.semKeycloak();
    } finally {
      clearTimeout(limite);
    }
  }

  private conectar(kc: Keycloak): void {
    const t = kc.tokenParsed as { sub?: string; name?: string; preferred_username?: string; roles?: string[] } | undefined;
    if (!t?.sub) { this.estado.set('entrar'); return; }
    const anterior = this.usuario(), trocou = this.estado() !== 'iniciando' && anterior?.id !== t.sub;
    const u: Usuario = { id: t.sub, nome: t.name || t.preferred_username || '', administrador: !!t.roles?.includes(PAPEL_DE_ADMINISTRADOR) };
    try { globalThis.localStorage?.setItem(CHAVE_DO_USUARIO, JSON.stringify(u)); } catch { /* sem armazenamento: só não abre sem internet */ }
    // Outra pessoa entrou enquanto a cópia local de alguém estava aberta: recomeça com a cópia certa.
    if (trocou) { this.pagina.recarregar(); return; }
    this.usuario.set(u);
    this.estado.set('conectado');
  }

  private semKeycloak(): void { this.estado.set(this.usuario() ? 'copia-local' : 'bloqueado'); }

  private async keycloakResponde(): Promise<boolean> {
    try {
      const r = await fetch('/sso/realms/hortiva/.well-known/openid-configuration', { cache: 'no-store', signal: AbortSignal.timeout(ESPERA_DO_KEYCLOAK_MS) });
      return r.ok;
    } catch { return false; }
  }

  private esquecerUsuario(): void {
    try { globalThis.localStorage?.removeItem(CHAVE_DO_USUARIO); } catch { /* sem permissão: nada foi guardado */ }
  }

  private lerUsuario(): Usuario | null {
    try {
      const u = JSON.parse(globalThis.localStorage?.getItem(CHAVE_DO_USUARIO) ?? 'null') as Usuario | null;
      return u && typeof u.id === 'string' && u.id ? { id: u.id, nome: String(u.nome ?? ''), administrador: u.administrador === true } : null;
    } catch { return null; }
  }
}
