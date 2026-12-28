<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { estado, type Aba } from '../estado';
import IconeCategoria from '../componentes/IconeCategoria.vue';
import { dinheiro, nomeMes } from '../formato';
import type { Edicao, Resumo } from '../tipos';

const { r } = defineProps<{ r: Resumo }>();
const ABAS: { id: Aba; nome: string; novo: string; tipo: 'gasto' | 'fixa' | 'parcelada' | 'extra' }[] = [
  { id: 'gastos', nome: 'Dia a dia', novo: 'Novo gasto', tipo: 'gasto' },
  { id: 'fixas', nome: 'Fixas', novo: 'Nova conta fixa', tipo: 'fixa' },
  { id: 'parceladas', nome: 'Parceladas', novo: 'Nova compra', tipo: 'parcelada' },
  { id: 'entradas', nome: 'Entradas', novo: 'Nova entrada', tipo: 'extra' },
];
const totalDe = (a: Aba) => (a === 'entradas' ? r.entrou : r.totais[a]);
const corDe = (a: Aba) => (a === 'entradas' ? 'var(--entradas)' : `var(--${a})`);
const aba = computed(() => ABAS.find((a) => a.id === estado.aba)!);

interface Linha { id: string; nome: string; sub: string; extra: string; valor: number; icone: string; editar: Edicao | null; carteira?: number | null; carne?: { total: number; numero: number } }
const busca = ref('');
watch(() => estado.aba, () => (busca.value = ''));
const diaDe = (d: string | null) => (d ? +d.slice(8, 10) : 0);
const nomeCarteira = (id: number | null) => r.carteiras.find((c) => c.id === id)?.nome;
// Com um cartão só, repetir o nome dele em cada linha só polui.
const comCarteira = (sub: string, id: number | null) => (r.carteiras.length > 1 && nomeCarteira(id) ? `${sub}, ${nomeCarteira(id)}` : sub);

const linhas = computed<Linha[]>(() => {
  switch (estado.aba) {
    case 'gastos': return [...r.gastos].sort((a, b) => diaDe(b.data) - diaDe(a.data) || b.id - a.id).map((g) => ({
      id: `g${g.id}`, nome: g.descricao || g.categoria, sub: comCarteira(g.categoria, g.carteiraId), carteira: g.carteiraId, extra: g.data ? `dia ${diaDe(g.data)}` : '', valor: g.valor, icone: g.categoria, editar: { tipo: 'gasto', item: g } }));
    case 'fixas': return r.fixas.map((f) => ({
      id: `f${f.id}`, nome: f.nome, sub: comCarteira(f.categoria, f.carteiraId), carteira: f.carteiraId, extra: f.ajustada ? `normal ${dinheiro(f.valorNormal)}` : '', valor: f.valor, icone: f.categoria, editar: { tipo: 'fixa', item: f } }));
    case 'parceladas': return r.parceladas.map((p) => ({
      id: `p${p.id}`, nome: p.nome, sub: comCarteira(`${p.categoria}${p.minhaParte < 100 ? `, sua parte é ${p.minhaParte}%` : ''}`, p.carteiraId), carteira: p.carteiraId,
      extra: p.numero === p.total ? 'última parcela' : `${p.numero} de ${p.total}`, valor: p.valor, icone: p.categoria,
      editar: { tipo: 'parcelada', item: p }, carne: p.total <= 24 ? { total: p.total, numero: p.numero } : undefined }));
    default: return [
      { id: 'salario', nome: 'Salário', sub: 'Mude em Ajustes', extra: '', valor: r.salario, icone: 'Salário', editar: null },
      ...r.extras.map((e) => ({ id: `e${e.id}`, nome: e.descricao, sub: 'Entrada extra', extra: '', valor: e.valor, icone: 'Entrada', editar: { tipo: 'extra', item: e } as Edicao })),
    ];
  }
});
const usaFiltro = computed(() => estado.aba !== 'entradas' && r.carteiras.length > 0);
const porCarteira = computed(() => {
  const f = estado.filtroCarteira;
  if (!usaFiltro.value || !f) return linhas.value;
  return linhas.value.filter((l) => (f === -1 ? !l.carteira : l.carteira === f));
});
const filtradas = computed(() => {
  const q = busca.value.trim().toLocaleLowerCase('pt-BR');
  return q ? porCarteira.value.filter((l) => `${l.nome} ${l.sub}`.toLocaleLowerCase('pt-BR').includes(q)) : porCarteira.value;
});
const totalVisivel = computed(() => (usaFiltro.value && estado.filtroCarteira ? porCarteira.value.reduce((t, l) => t + l.valor, 0) : totalDe(estado.aba)));
const filtroNome = computed(() => (estado.filtroCarteira === -1 ? 'sem cartão' : nomeCarteira(estado.filtroCarteira)));
// Gastos do dia a dia agrupados por dia; os demais numa lista só.
const grupos = computed(() => {
  if (estado.aba !== 'gastos') return [{ titulo: '', itens: filtradas.value, soma: 0 }];
  const mapa = new Map<string, Linha[]>();
  for (const l of filtradas.value) { const t = l.extra ? `Dia ${l.extra.slice(4)}` : 'Sem dia'; mapa.set(t, [...(mapa.get(t) ?? []), l]); }
  const lista = [...mapa].map(([titulo, itens]) => ({ titulo, itens, soma: itens.reduce((s, l) => s + l.valor, 0) }));
  // Sem nenhum gasto com dia, o título "Sem dia" só repetiria o total.
  return lista.length === 1 && lista[0].titulo === 'Sem dia' ? [{ ...lista[0], titulo: '' }] : lista;
});
function abrir(l: Linha) { if (l.editar) estado.edicao = l.editar; else estado.tela = 'ajustes'; }
const vazio = computed(() => ({
  gastos: `Nenhum gasto em ${nomeMes(r.mes)}. Use “Novo gasto” quando gastar em algo.`,
  fixas: `Nenhuma conta fixa em ${nomeMes(r.mes)}. Use “Nova conta fixa” para cadastrar.`,
  parceladas: `Nenhuma parcela em ${nomeMes(r.mes)}. Mês livre!`,
  entradas: '',
})[estado.aba]);
</script>

<template>
  <div class="contas" :style="{ '--cor': corDe(estado.aba) }">
    <div class="abas" role="group" aria-label="Tipo de conta">
      <button v-for="a in ABAS" :key="a.id" :aria-pressed="estado.aba === a.id" :style="{ '--cor-aba': corDe(a.id) }" @click="estado.aba = a.id">
        <i class="aba-ponto" aria-hidden="true" /><span>{{ a.nome }}</span><span class="aba-total num">{{ dinheiro(totalDe(a.id)) }}</span>
      </button>
    </div>

    <div v-if="usaFiltro" class="filtro" role="group" aria-label="Filtrar por cartão ou conta">
      <button :aria-pressed="estado.filtroCarteira === 0" @click="estado.filtroCarteira = 0">Todos</button>
      <button v-for="c in r.carteiras" :key="c.id" :aria-pressed="estado.filtroCarteira === c.id" :style="{ '--c': c.cor }" @click="estado.filtroCarteira = c.id">
        <i aria-hidden="true" />{{ c.nome }}</button>
      <button :aria-pressed="estado.filtroCarteira === -1" @click="estado.filtroCarteira = -1">Sem cartão</button>
    </div>

    <section class="cartao lista-cartao">
      <div class="cabeca">
        <div>
          <p class="suave">{{ aba.nome }}{{ usaFiltro && estado.filtroCarteira ? ` ${filtroNome ? `em ${filtroNome}` : ''}` : '' }}, {{ porCarteira.length }} {{ porCarteira.length === 1 ? 'item' : 'itens' }}</p>
          <p class="total grande-num num">{{ dinheiro(totalVisivel) }}</p>
        </div>
        <div class="acoes">
          <label v-if="linhas.length > 5" class="busca">
            <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="m20 20-4.5-4.5M11 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12z" /></svg>
            <input v-model="busca" type="search" placeholder="Buscar" aria-label="Buscar nesta lista" />
          </label>
          <button class="novo" @click="estado.edicao = { tipo: aba.tipo }">
            <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg><span>{{ aba.novo }}</span>
          </button>
        </div>
      </div>

      <template v-for="g in grupos" :key="g.titulo">
        <h3 v-if="g.titulo" class="grupo"><span>{{ g.titulo }}</span><span class="num">{{ dinheiro(g.soma ?? 0) }}</span></h3>
        <ul class="lista">
          <li v-for="l in g.itens" :key="l.id"><button @click="abrir(l)">
            <IconeCategoria class="avatar" :nome="l.icone" />
            <span class="nome">{{ l.nome }}</span>
            <small class="sub">{{ l.sub }}</small>
            <small class="extra">{{ estado.aba === 'gastos' ? '' : l.extra }}</small>
            <strong class="num valor">{{ dinheiro(l.valor) }}</strong>
            <span v-if="l.carne" class="carne" aria-hidden="true"><i v-for="n in l.carne.total" :key="n" :class="{ paga: n < l.carne.numero, atual: n === l.carne.numero }" /></span>
          </button></li>
        </ul>
      </template>
      <p v-if="!filtradas.length" class="vazio">{{ busca ? `Nada encontrado para “${busca}”.` : vazio }}</p>
    </section>
  </div>
</template>

<style scoped>
/* ---------- Abas segmentadas ---------- */
.abas { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; padding: 4px; margin-bottom: 14px; border-radius: 16px;
  background: var(--trilho); border: 1px solid var(--linha); }
.abas button { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 0 6px; border-radius: 12px;
  font-size: .84rem; font-weight: 560; color: var(--suave); transition: background .15s, color .15s, box-shadow .15s; }
.abas button[aria-pressed='true'] { background: var(--cartao); color: var(--tinta); font-weight: 640; box-shadow: var(--sombra); }
.aba-ponto { display: none; width: 8px; height: 8px; border-radius: 50%; background: var(--cor-aba); flex: none; }
.aba-total { display: none; }

/* ---------- Filtro por cartão ---------- */
.filtro { display: flex; gap: 6px; margin: -4px -16px 12px; padding: 0 16px 2px; overflow-x: auto; scrollbar-width: none; }
.filtro::-webkit-scrollbar { display: none; }
.filtro button { flex: none; display: inline-flex; align-items: center; gap: 7px; min-height: 36px; padding: 0 13px; border-radius: 99px; font-size: .82rem; font-weight: 560;
  color: var(--suave); background: var(--cartao); border: 1px solid var(--linha); white-space: nowrap; }
.filtro button i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
.filtro button[aria-pressed='true'] { color: var(--acento); border-color: var(--acento); background: var(--acento-suave); font-weight: 620; }

/* ---------- Cabeçalho da lista ---------- */
.lista-cartao { padding: 18px 16px 8px; }
.cabeca { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px; margin-bottom: 10px; }
.cabeca .suave { font-size: .88rem; }
.total { font-size: 2.2rem; line-height: 1.1; margin-top: 2px; color: var(--tinta); }
.acoes { display: flex; gap: 8px; width: 100%; }
.busca { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 12px; border-radius: 12px; background: var(--trilho); color: var(--suave); }
.busca input { flex: 1; width: 100%; min-width: 0; border: 0; background: none; outline: none; color: var(--tinta); }
.busca:focus-within { box-shadow: 0 0 0 2px var(--acento); }
.novo { display: inline-flex; align-items: center; gap: 6px; min-height: 42px; padding: 0 14px; border-radius: 12px; font-weight: 600; font-size: .9rem;
  color: var(--acento); background: var(--acento-suave); transition: background .15s; margin-left: auto; white-space: nowrap; flex: none; }
.novo:hover { background: color-mix(in srgb, var(--acento) 18%, var(--cartao)); }

/* ---------- Lista ---------- */
.grupo { display: flex; justify-content: space-between; padding: 14px 4px 6px; font-size: .78rem; font-weight: 600; color: var(--suave); letter-spacing: 0; }
.lista li + li { border-top: 1px solid var(--linha); }
.lista button { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; grid-template-areas: 'a n v' 'a s x' 'k k k'; column-gap: 12px; row-gap: 1px; align-items: center;
  width: calc(100% + 16px); margin: 0 -8px; padding: 11px 8px; border-radius: 14px; text-align: left; transition: background .15s; }
.lista button:hover { background: var(--trilho); }
.avatar { grid-area: a; }
.nome { grid-area: n; font-weight: 560; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.valor { grid-area: v; font-weight: 620; text-align: right; }
.sub { grid-area: s; color: var(--suave); font-size: .82rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.extra { grid-area: x; color: var(--suave); font-size: .82rem; text-align: right; }
.carne { grid-area: k; display: flex; gap: 3px; margin-top: 9px; }
.carne i { flex: 1; height: 5px; border-radius: 3px; background: var(--trilho); }
.lista button:hover .carne i:not(.paga):not(.atual) { background: var(--linha); }
.carne .paga { background: color-mix(in srgb, var(--parceladas) 40%, var(--trilho)); } .carne .atual { background: var(--parceladas); }
.vazio { padding: 32px 12px 40px; color: var(--suave); text-align: center; }

/* ---------- Tablet e desktop ---------- */
@media (min-width: 720px) {
  .abas { gap: 12px; padding: 0; margin-bottom: 18px; background: none; border: 0; }
  .abas button { display: grid; grid-template-columns: auto 1fr; justify-items: start; align-items: center; row-gap: 4px; min-height: 0; padding: 16px 18px;
    border-radius: 18px; background: var(--cartao); border: 1px solid var(--linha); box-shadow: var(--sombra); font-size: .88rem; text-align: left; }
  .abas button:hover:not([aria-pressed='true']) { border-color: color-mix(in srgb, var(--suave) 40%, var(--linha)); }
  .abas button[aria-pressed='true'] { border-color: var(--cor-aba); box-shadow: 0 0 0 3px color-mix(in srgb, var(--cor-aba) 16%, transparent), var(--sombra); }
  .aba-ponto { display: block; }
  .aba-total { display: block; grid-column: 1 / -1; font-size: 1.3rem; font-weight: 650; letter-spacing: -.03em; color: var(--tinta); }
  .lista-cartao { padding: 26px 24px 12px; }
  .filtro { margin: 0 0 16px; padding: 0; flex-wrap: wrap; }
  .acoes { width: auto; }
  .busca { width: 240px; flex: none; }
  .total { font-size: 2.6rem; }
}
@media (min-width: 1120px) {
  .lista button { grid-template-columns: 40px minmax(0, 2fr) minmax(0, 1.3fr) minmax(0, 1fr) 140px; grid-template-areas: 'a n s x v' 'a k k k k'; column-gap: 20px; min-height: 60px; }
  .sub, .extra { font-size: .88rem; }
  .extra { text-align: left; }
  .carne { margin-top: 6px; max-width: 420px; }
}
</style>
