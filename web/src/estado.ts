import { reactive } from 'vue';
import type { Carteira, Edicao, Meta, Resumo, Usuario } from './tipos';

export type Aba = 'gastos' | 'fixas' | 'parceladas' | 'entradas';
export type Tela = 'inicio' | 'contas' | 'calendario' | 'comparar' | 'carteira' | 'metas' | 'ajustes';
export const estado = reactive({
  sessao: 'verificando' as 'verificando' | 'fora' | 'dentro',
  tela: 'inicio' as Tela,
  aba: 'gastos' as Aba,
  resumo: null as Resumo | null,
  usuario: null as Usuario | null,
  mesAtual: '',
  carregando: false, erro: '', aviso: '',
  edicao: null as Edicao | null,
  /** Edição de cartão/conta ou de meta. `{}` sem item cria um novo. */
  editarCarteira: null as { item?: Carteira } | null,
  editarMeta: null as { item?: Meta } | null,
  /** Filtro do extrato por cartão/conta. 0 = todos; -1 = sem cartão. */
  filtroCarteira: 0,
});

// Lembra o último cartão usado para já vir marcado no próximo lançamento.
const CHAVE = 'meu-controle:carteira';
export const ultimaCarteira = () => Number(localStorage.getItem(CHAVE)) || null;
export const lembrarCarteira = (id: number | null) => (id ? localStorage.setItem(CHAVE, String(id)) : localStorage.removeItem(CHAVE));

export async function api<T = void>(caminho: string, metodo = 'GET', corpo?: object): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/${caminho}`, {
      method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : undefined, body: corpo && JSON.stringify(corpo),
    });
  } catch { throw new Error('Sem conexão com o servidor. Confira a internet e tente de novo.'); }
  if (r.status === 401 && caminho !== 'auth/entrar') { estado.sessao = 'fora'; estado.resumo = null; estado.usuario = null; }
  const texto = await r.text();
  let json: any = null;
  try { json = texto ? JSON.parse(texto) : null; } catch { /* resposta de proxy, não da API */ }
  if (!r.ok) {
    if (r.status === 429) throw new Error('Muitas tentativas. Espere um minuto e tente de novo.');
    throw new Error([json?.message].flat()[0] || 'O servidor não respondeu direito. Tente de novo.');
  }
  return json as T;
}

let pedido = 0;
export async function carregar(mes = estado.resumo?.mes) {
  const este = ++pedido;
  estado.carregando = true; estado.erro = '';
  try {
    if (!estado.usuario) void api<Usuario>('auth/eu').then((u) => (estado.usuario = u), () => {});
    const r = await api<Resumo>(mes ? `resumo/${mes}` : 'resumo');
    if (este === pedido) { estado.resumo = r; estado.sessao = 'dentro'; if (!mes) estado.mesAtual = r.mes; }
  } catch (e) {
    if (este === pedido) estado.erro = (e as Error).message;
  } finally { if (este === pedido) estado.carregando = false; }
}

let relogio = 0;
export function avisar(texto: string) {
  estado.aviso = texto; clearTimeout(relogio);
  relogio = window.setTimeout(() => (estado.aviso = ''), 2500);
}
export function abrirAba(aba: Aba, carteira = 0) { estado.aba = aba; estado.filtroCarteira = carteira; estado.tela = 'contas'; window.scrollTo(0, 0); }
export function irPara(tela: Tela) { estado.tela = tela; window.scrollTo(0, 0); }
