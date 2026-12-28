<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import IconeCategoria from '../componentes/IconeCategoria.vue';
import { api, carregar } from '../estado';
import { dinheiro, dinheiroCurto, mesAno, mesCurto, nomeMes, somarMes } from '../formato';
import type { Comparativo, Resumo } from '../tipos';

const { r } = defineProps<{ r: Resumo }>();

/* ---------- Dados ---------- */
const c = ref<Comparativo | null>(null);
const erro = ref('');
// Liga as barras depois de desenhar, para elas crescerem uma vez ao abrir.
const pronto = ref(false);
async function buscar(mes: string) {
  erro.value = '';
  try {
    const novo = await api<Comparativo>(`comparativo/${mes}`);
    if (mes === r.mes) { c.value = novo; requestAnimationFrame(() => requestAnimationFrame(() => (pronto.value = true))); }
  } catch (e) { erro.value = (e as Error).message; }
}
onMounted(() => buscar(r.mes));
watch(() => r.mes, (m) => buscar(m));

const atual = computed(() => c.value?.meses.at(-1) ?? null);
const anterior = computed(() => (c.value && c.value.meses.length > 1 ? c.value.meses.at(-2)! : null));

/* ---------- Veredito: gastou mais ou menos ---------- */
const pct = (agora: number, antes: number) => (antes ? Math.round(((agora - antes) / antes) * 100) : null);
const veredito = computed(() => {
  if (!atual.value || !anterior.value) return null;
  const dif = atual.value.saiu - anterior.value.saiu;
  const sentido = Math.abs(dif) < 100 ? 'igual' : dif > 0 ? 'mais' : 'menos';
  return { dif, sentido, pct: pct(atual.value.saiu, anterior.value.saiu) };
});
const maiorDuelo = computed(() => Math.max(atual.value?.saiu ?? 0, anterior.value?.saiu ?? 0, 1));

const TIPOS = [
  { id: 'fixas', nome: 'Contas fixas' },
  { id: 'parceladas', nome: 'Parcelas' },
  { id: 'gastos', nome: 'Dia a dia' },
] as const;
const sinal = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '');

/* ---------- Evolução (colunas empilhadas) ---------- */
const maiorMes = computed(() => Math.max(1, ...(c.value?.meses ?? []).map((m) => m.saiu)));
const mediaMeses = computed(() => {
  const l = c.value?.meses ?? [];
  return l.length ? Math.round(l.reduce((t, m) => t + m.saiu, 0) / l.length) : 0;
});
// A coluna mais alta usa 88% da área: sobra espaço para o valor em cima.
const altura = (v: number) => `${(v / maiorMes.value) * 88}%`;

/* ---------- Categorias: o que subiu e o que caiu ---------- */
const todasCategorias = ref(false);
const mudancas = computed(() => {
  if (!atual.value || !anterior.value) return [];
  const antes = new Map(anterior.value.categorias.map((x) => [x.nome, x.valor]));
  const agora = new Map(atual.value.categorias.map((x) => [x.nome, x.valor]));
  return [...new Set([...antes.keys(), ...agora.keys()])]
    .map((nome) => ({ nome, antes: antes.get(nome) ?? 0, agora: agora.get(nome) ?? 0 }))
    .map((x) => ({ ...x, dif: x.agora - x.antes }))
    .filter((x) => x.dif !== 0)
    .sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif));
});
const maiorMudanca = computed(() => Math.max(1, ...mudancas.value.map((x) => Math.abs(x.dif))));
const mudancasVisiveis = computed(() => (todasCategorias.value ? mudancas.value : mudancas.value.slice(0, 7)));
const subiram = computed(() => mudancas.value.filter((x) => x.dif > 0).length);
const cairam = computed(() => mudancas.value.filter((x) => x.dif < 0).length);

/* ---------- No geral ---------- */
const campea = computed(() => c.value?.geral.categorias[0] ?? null);
const ranking = computed(() => c.value?.geral.categorias.slice(1, 6) ?? []);
const parte = (v: number) => (c.value?.geral.total ? Math.round((v / c.value.geral.total) * 100) : 0);
const periodo = computed(() => {
  const g = c.value?.geral;
  if (!g) return '';
  return g.meses === 1 ? `em ${mesAno(g.de)}` : `de ${mesAno(g.de)} a ${mesAno(g.ate)}`;
});
</script>

<template>
  <div class="comparar" :class="{ pronto }">
    <p v-if="erro" class="erro" role="alert">{{ erro }} <button class="link" @click="buscar(r.mes)">Tentar de novo</button></p>
    <template v-if="c && atual">
      <!-- Veredito do mês -->
      <section class="cartao veredito" :class="veredito?.sentido ?? 'primeiro'" aria-labelledby="veredito-titulo">
        <template v-if="veredito && anterior">
          <p class="duelo-rotulo"><span>{{ nomeMes(atual.mes) }}</span> comparado a <span>{{ nomeMes(anterior.mes) }}</span></p>
          <h2 id="veredito-titulo" class="frase">
            <template v-if="veredito.sentido === 'igual'">Você gastou praticamente o mesmo</template>
            <template v-else>Você gastou <span class="destaque num">{{ dinheiro(Math.abs(veredito.dif)) }}</span> a {{ veredito.sentido }}</template>
          </h2>
          <p v-if="veredito.pct !== null && veredito.sentido !== 'igual'" class="selo num">
            <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path :d="veredito.sentido === 'mais' ? 'M7 17 17 7M9 7h8v8' : 'M7 7l10 10M17 9v8H9'" /></svg>
            {{ Math.abs(veredito.pct) }}% {{ veredito.sentido === 'mais' ? 'acima' : 'abaixo' }} de {{ nomeMes(anterior.mes) }}
          </p>

          <div class="duelo" role="img" :aria-label="`${nomeMes(anterior.mes)}: ${dinheiro(anterior.saiu)}. ${nomeMes(atual.mes)}: ${dinheiro(atual.saiu)}.`">
            <div class="raia antes">
              <span class="raia-mes">{{ mesCurto(anterior.mes) }}</span>
              <div class="raia-trilho"><i :style="{ width: pronto ? `${(anterior.saiu / maiorDuelo) * 100}%` : '0%' }" /></div>
              <span class="raia-valor num">{{ dinheiro(anterior.saiu) }}</span>
            </div>
            <div class="raia agora">
              <span class="raia-mes">{{ mesCurto(atual.mes) }}</span>
              <div class="raia-trilho"><i :style="{ width: pronto ? `${(atual.saiu / maiorDuelo) * 100}%` : '0%' }" /></div>
              <span class="raia-valor num">{{ dinheiro(atual.saiu) }}</span>
            </div>
          </div>

          <ul class="tipos">
            <li v-for="t in TIPOS" :key="t.id" :class="t.id">
              <span class="tipo-nome"><i aria-hidden="true" />{{ t.nome }}</span>
              <strong class="num">{{ dinheiro(atual.totais[t.id]) }}</strong>
              <span class="tipo-dif num" :class="atual.totais[t.id] > anterior.totais[t.id] ? 'subiu' : atual.totais[t.id] < anterior.totais[t.id] ? 'caiu' : ''">
                <template v-if="atual.totais[t.id] === anterior.totais[t.id]">igual</template>
                <template v-else>{{ sinal(atual.totais[t.id] - anterior.totais[t.id]) }}{{ dinheiro(Math.abs(atual.totais[t.id] - anterior.totais[t.id])) }}</template>
              </span>
            </li>
          </ul>
          <dl class="extra">
            <div><dt>Entrou</dt><dd class="num">{{ dinheiro(atual.entrou) }} <small :class="{ caiu: atual.entrou > anterior.entrou, subiu: atual.entrou < anterior.entrou }">{{ atual.entrou === anterior.entrou ? 'igual' : `${sinal(atual.entrou - anterior.entrou)}${dinheiroCurto(Math.abs(atual.entrou - anterior.entrou))}` }}</small></dd></div>
            <div><dt>Sobrou</dt><dd class="num" :class="{ negativo: atual.sobra < 0 }">{{ dinheiro(atual.sobra) }} <small :class="{ caiu: atual.sobra > anterior.sobra, subiu: atual.sobra < anterior.sobra }">{{ atual.sobra === anterior.sobra ? 'igual' : `${sinal(atual.sobra - anterior.sobra)}${dinheiroCurto(Math.abs(atual.sobra - anterior.sobra))}` }}</small></dd></div>
          </dl>
        </template>
        <template v-else>
          <p class="duelo-rotulo">{{ nomeMes(atual.mes) }}</p>
          <h2 id="veredito-titulo" class="frase">Saíram <span class="destaque num">{{ dinheiro(atual.saiu) }}</span></h2>
          <p class="suave primeiro-texto">{{ nomeMes(atual.mes) }} é o primeiro mês registrado. A comparação começa em {{ nomeMes(somarMes(atual.mes, 1)) }}.</p>
        </template>
      </section>

      <!-- Evolução dos últimos meses -->
      <section class="cartao evolucao" aria-labelledby="evolucao-titulo">
        <div class="cartao-topo">
          <h2 id="evolucao-titulo">Últimos {{ c.meses.length }} {{ c.meses.length === 1 ? 'mês' : 'meses' }}</h2>
          <span class="suave media-rotulo">Média <strong class="num">{{ dinheiroCurto(mediaMeses) }}</strong></span>
        </div>
        <div class="colunas" :style="{ '--frac': (mediaMeses / maiorMes) * 0.88 }">
          <i v-if="c.meses.length > 1" class="linha-media" aria-hidden="true" />
          <button v-for="(m, i) in c.meses" :key="m.mes" class="coluna" :class="{ ativa: m.mes === atual.mes, ponta: i === 0 && c.meses.length > 1, fim: i === c.meses.length - 1 && c.meses.length > 1 }"
            :style="{ '--f': (m.saiu / maiorMes) * 0.88 }" :aria-label="`${mesAno(m.mes)}: saíram ${dinheiro(m.saiu)}`" :aria-current="m.mes === atual.mes ? 'date' : undefined" @click="m.mes !== atual.mes && carregar(m.mes)">
            <span class="area">
              <span class="coluna-valor num">{{ dinheiroCurto(m.saiu) }}</span>
              <span class="pilha" :style="{ height: pronto ? altura(m.saiu) : '0%' }">
                <i class="gastos" :style="{ flexGrow: m.totais.gastos }" />
                <i class="parceladas" :style="{ flexGrow: m.totais.parceladas }" />
                <i class="fixas" :style="{ flexGrow: m.totais.fixas }" />
              </span>
            </span>
            <span class="coluna-mes">{{ mesCurto(m.mes) }}</span>
            <span class="coluna-dica" aria-hidden="true">
              <strong>{{ mesAno(m.mes) }}</strong>
              <span v-for="t in TIPOS" :key="t.id"><i :class="t.id" />{{ t.nome }}<b class="num">{{ dinheiroCurto(m.totais[t.id]) }}</b></span>
              <span class="cd-total">Total<b class="num">{{ dinheiro(m.saiu) }}</b></span>
            </span>
          </button>
        </div>
        <p class="legenda"><span><i class="fixas" />Fixas</span><span><i class="parceladas" />Parcelas</span><span><i class="gastos" />Dia a dia</span><span class="dica suave">Toque num mês para abrir</span></p>
      </section>

      <!-- Categorias: o que mudou -->
      <section v-if="mudancas.length" class="cartao categorias" aria-labelledby="cat-titulo">
        <div class="cartao-topo">
          <div>
            <h2 id="cat-titulo">O que mudou por categoria</h2>
            <p class="suave cat-sub">{{ subiram }} {{ subiram === 1 ? 'subiu' : 'subiram' }}, {{ cairam }} {{ cairam === 1 ? 'caiu' : 'caíram' }}</p>
          </div>
        </div>
        <div class="eixo" aria-hidden="true"><span>Gastou menos</span><span>Gastou mais</span></div>
        <ul>
          <li v-for="x in mudancasVisiveis" :key="x.nome" :class="x.dif > 0 ? 'subiu' : 'caiu'">
            <IconeCategoria :nome="x.nome" :tamanho="34" />
            <div class="cat-texto">
              <span class="cat-nome">{{ x.nome }}</span>
              <span class="cat-de num">{{ dinheiro(x.antes) }} <span aria-hidden="true">→</span><span class="oculto"> para </span> {{ dinheiro(x.agora) }}</span>
            </div>
            <strong class="cat-dif num">{{ sinal(x.dif) }}{{ dinheiro(Math.abs(x.dif)) }}</strong>
            <div class="divergente" aria-hidden="true">
              <i :style="{ width: pronto ? `${(Math.abs(x.dif) / maiorMudanca) * 50}%` : '0%' }" />
            </div>
          </li>
        </ul>
        <button v-if="mudancas.length > 7" class="link mais" @click="todasCategorias = !todasCategorias">{{ todasCategorias ? 'Mostrar menos' : `Ver todas (${mudancas.length})` }}</button>
      </section>

      <!-- No geral -->
      <section class="cartao geral" aria-labelledby="geral-titulo">
        <div class="cartao-topo"><h2 id="geral-titulo">No geral</h2><span class="suave periodo">{{ periodo }}</span></div>
        <template v-if="campea">
          <div class="campea" :style="{ '--parte': `${parte(campea.valor)}` }">
            <IconeCategoria :nome="campea.nome" :tamanho="56" />
            <p class="campea-rotulo">Onde você mais gastou</p>
            <p class="campea-nome">{{ campea.nome }}</p>
            <p class="campea-valor num">{{ dinheiro(campea.valor) }}</p>
            <div class="campea-barra" aria-hidden="true"><i :style="{ width: pronto ? `${parte(campea.valor)}%` : '0%' }" /></div>
            <p class="campea-detalhe suave"><strong class="num">{{ parte(campea.valor) }}%</strong> de tudo que saiu<template v-if="c.geral.meses > 1">, média de <strong class="num">{{ dinheiro(campea.media) }}</strong> por mês</template></p>
          </div>
          <ol v-if="ranking.length" class="ranking">
            <li v-for="(x, i) in ranking" :key="x.nome">
              <span class="posicao num" aria-hidden="true">{{ i + 2 }}º</span>
              <IconeCategoria :nome="x.nome" :tamanho="32" />
              <span class="rk-nome">{{ x.nome }}</span>
              <span class="rk-valor num">{{ dinheiro(x.valor) }}</span>
              <span class="rk-parte num suave">{{ parte(x.valor) }}%</span>
              <div class="rk-barra" aria-hidden="true"><i :style="{ width: pronto ? `${(x.valor / campea.valor) * 100}%` : '0%' }" /></div>
            </li>
          </ol>
          <dl class="totais-gerais">
            <div><dt>Total que saiu</dt><dd class="num">{{ dinheiro(c.geral.total) }}</dd></div>
            <div><dt>Média por mês</dt><dd class="num">{{ dinheiro(c.geral.mediaMensal) }}</dd></div>
          </dl>
        </template>
        <p v-else class="suave">Nada lançado ainda.</p>
      </section>
    </template>
    <div v-else-if="!erro" class="esqueleto" aria-busy="true"><div class="cartao" /><div class="cartao" /></div>
  </div>
</template>

<style scoped>
.comparar { display: grid; gap: 14px; --subiu: var(--negativo); --caiu: var(--acento); }
.oculto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

/* ---------- Veredito ---------- */
.veredito { position: relative; overflow: hidden; display: grid; gap: 14px; padding: 24px 20px; isolation: isolate; --tom: var(--acento); }
.veredito.mais { --tom: var(--subiu); }
.veredito.igual, .veredito.primeiro { --tom: var(--suave); }
.veredito::before { content: ''; position: absolute; z-index: -1; inset: -40% -20% auto auto; width: 70%; aspect-ratio: 1; border-radius: 50%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--tom) 16%, transparent), transparent); }
.duelo-rotulo { font-size: .86rem; color: var(--suave); font-weight: 520; }
.duelo-rotulo span { display: inline-block; color: var(--tinta); font-weight: 620; }
.duelo-rotulo span::first-letter { text-transform: uppercase; }
.frase { font-size: 1.6rem; font-weight: 680; letter-spacing: -.035em; line-height: 1.15; text-wrap: balance; }
.destaque { color: var(--tom); }
.selo { justify-self: start; display: inline-flex; align-items: center; gap: 6px; margin-top: -4px; padding: 5px 11px 5px 7px; border-radius: 99px;
  font-size: .84rem; font-weight: 620; color: var(--tom); background: color-mix(in srgb, var(--tom) 12%, var(--cartao)); }
.selo .icone { width: 16px; height: 16px; stroke-width: 2.4; }
.primeiro-texto { font-size: .92rem; }

.duelo { display: grid; gap: 10px; margin-top: 6px; }
.raia { display: grid; grid-template-columns: 34px 1fr auto; align-items: center; gap: 10px; }
.raia-mes { font-size: .8rem; font-weight: 600; color: var(--suave); text-transform: capitalize; }
.raia-trilho { height: 14px; border-radius: 7px; background: var(--trilho); overflow: hidden; }
.raia-trilho i { display: block; height: 100%; border-radius: 7px; transition: width .9s cubic-bezier(.2, .8, .2, 1); }
.antes i { background: color-mix(in srgb, var(--suave) 45%, var(--trilho)); }
.agora i { background: var(--tom); }
.agora .raia-mes { color: var(--tinta); }
.raia-valor { font-size: .9rem; font-weight: 600; min-width: 96px; text-align: right; }
.antes .raia-valor { color: var(--suave); font-weight: 520; }

.tipos { display: grid; gap: 6px; margin-top: 4px; }
.tipos li { display: grid; grid-template-columns: 1fr auto; grid-template-areas: 'n v' 'n d'; column-gap: 12px; align-items: center; padding: 10px 14px; border-radius: 14px; background: var(--trilho); }
.tipo-nome { grid-area: n; } .tipos strong { grid-area: v; text-align: right; } .tipo-dif { grid-area: d; text-align: right; }
.tipo-nome { display: flex; align-items: center; gap: 8px; font-size: .86rem; color: var(--suave); font-weight: 520; }
.tipo-nome i { width: 7px; height: 7px; border-radius: 50%; flex: none; }
.tipos .fixas i { background: var(--fixas); } .tipos .parceladas i { background: var(--parceladas); } .tipos .gastos i { background: var(--gastos); }
.tipos strong { font-size: .95rem; font-weight: 640; }
.tipo-dif { font-size: .76rem; font-weight: 600; color: var(--suave); }
.tipo-dif.subiu { color: var(--subiu); } .tipo-dif.caiu { color: var(--caiu); }
.extra { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding-top: 14px; border-top: 1px solid var(--linha); }
.extra dt { font-size: .78rem; color: var(--suave); }
.extra dd { font-weight: 620; }
.extra small { font-size: .76rem; font-weight: 600; margin-left: 2px; color: var(--suave); }
.extra small.subiu { color: var(--subiu); } .extra small.caiu { color: var(--caiu); }

/* ---------- Evolução ---------- */
.media-rotulo { font-size: .84rem; } .media-rotulo strong { color: var(--tinta); font-weight: 620; }
.colunas { position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; height: 220px; }
/* Linha da média: mesma escala das colunas (a área das barras fica acima dos 28px do nome do mês). */
.linha-media { position: absolute; z-index: 1; left: 0; right: 0; bottom: calc(28px + (100% - 28px) * var(--frac, 0)); border-top: 1.5px dashed color-mix(in srgb, var(--tinta) 30%, transparent); pointer-events: none; }
.coluna { display: grid; grid-template-rows: minmax(0, 1fr) 22px; justify-items: center; row-gap: 6px; min-width: 0; height: 100%; padding: 0; border-radius: 12px; }
.area { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 6px; width: 100%; height: 100%; min-height: 0; }
.coluna-valor { font-size: .72rem; font-weight: 600; color: var(--suave); transition: color .2s; }
.pilha { flex: none; display: flex; flex-direction: column; width: min(44px, 80%); min-height: 4px; border-radius: 10px; overflow: hidden;
  opacity: .42; transition: height .9s cubic-bezier(.2, .8, .2, 1), opacity .2s; }
.pilha i { display: block; flex-basis: 0; min-height: 0; }
.pilha .fixas { background: var(--fixas); } .pilha .parceladas { background: var(--parceladas); } .pilha .gastos { background: var(--gastos); }
.coluna-mes { align-self: center; font-size: .76rem; font-weight: 560; color: var(--suave); text-transform: capitalize; }
.coluna { position: relative; }
.pilha { transition: height .9s cubic-bezier(.2, .8, .2, 1), opacity .2s, transform .3s cubic-bezier(.2, .8, .2, 1), box-shadow .3s; }
.coluna:hover .pilha, .coluna:focus-visible .pilha { opacity: 1; transform: translateY(-5px) scaleX(1.08); box-shadow: 0 14px 24px -12px color-mix(in srgb, var(--fixas) 75%, transparent); }
.coluna:hover .coluna-valor, .coluna:hover .coluna-mes { color: var(--tinta); }
.colunas:has(.coluna:hover) .coluna:not(:hover) .pilha { opacity: .22; }
/* Detalhe do mês sob o mouse, logo acima da coluna */
.coluna-dica { position: absolute; z-index: 3; left: 50%; bottom: calc(28px + (100% - 28px) * var(--f, 0) + 30px); display: grid; gap: 3px; min-width: 150px;
  padding: 9px 12px; border-radius: 12px; text-align: left; font-size: .76rem; color: var(--suave); white-space: nowrap; pointer-events: none;
  background: var(--cartao); box-shadow: var(--sombra-alta), inset 0 0 0 1px var(--linha);
  opacity: 0; transform: translate(-50%, 6px); transition: opacity .18s, transform .22s cubic-bezier(.2, .8, .2, 1); }
.coluna.ponta .coluna-dica { transform: translate(-20%, 6px); } .coluna.fim .coluna-dica { transform: translate(-80%, 6px); }
.coluna:hover .coluna-dica, .coluna:focus-visible .coluna-dica { opacity: 1; transform: translate(-50%, 0); }
.coluna.ponta:hover .coluna-dica, .coluna.ponta:focus-visible .coluna-dica { transform: translate(-20%, 0); }
.coluna.fim:hover .coluna-dica, .coluna.fim:focus-visible .coluna-dica { transform: translate(-80%, 0); }
.coluna-dica strong { margin-bottom: 2px; font-size: .82rem; font-weight: 650; color: var(--tinta); text-transform: capitalize; }
.coluna-dica span { display: flex; align-items: center; gap: 6px; }
.coluna-dica i { width: 7px; height: 7px; border-radius: 2px; }
.coluna-dica .fixas { background: var(--fixas); } .coluna-dica .parceladas { background: var(--parceladas); } .coluna-dica .gastos { background: var(--gastos); }
.coluna-dica b { margin-left: auto; padding-left: 12px; font-weight: 620; color: var(--tinta); }
.cd-total { margin-top: 3px; padding-top: 5px; border-top: 1px solid var(--linha); }

/* Barras das outras seções: brilho e engrossam ao passar o mouse */
.raia-trilho, .divergente, .rk-barra, .campea-barra { transition: transform .25s cubic-bezier(.2, .8, .2, 1); }
.raia-trilho i, .divergente i, .rk-barra i, .campea-barra i { transition: width .9s cubic-bezier(.2, .8, .2, 1), filter .25s, box-shadow .25s; }
.raia:hover .raia-trilho { transform: scaleY(1.25); }
.raia:hover .raia-trilho i { filter: brightness(1.1); box-shadow: 0 0 14px -2px color-mix(in srgb, var(--tom) 50%, transparent); }
.categorias li, .ranking li { transition: background .2s; border-radius: 12px; }
.categorias li:hover, .ranking li:hover { background: color-mix(in srgb, var(--trilho) 60%, transparent); }
.categorias li:hover .divergente { transform: scaleY(1.4); }
.subiu:hover .divergente i { box-shadow: 0 0 12px -2px color-mix(in srgb, var(--subiu) 60%, transparent); }
.caiu:hover .divergente i { box-shadow: 0 0 12px -2px color-mix(in srgb, var(--caiu) 60%, transparent); }
.ranking li:hover .rk-barra { transform: scaleY(1.6); }
.ranking li:hover .rk-barra i { filter: brightness(1.15) saturate(1.3); }
.campea:hover .campea-barra { transform: scaleY(1.3); }
.campea:hover .campea-barra i { box-shadow: 0 0 14px -2px color-mix(in srgb, var(--acento) 60%, transparent); }
.campea::after { transition: transform .6s cubic-bezier(.2, .8, .2, 1); }
.campea:hover::after { transform: scale(1.15) rotate(10deg); }
.coluna.ativa .pilha { opacity: 1; box-shadow: 0 10px 20px -10px color-mix(in srgb, var(--fixas) 70%, transparent); }
.coluna.ativa .coluna-valor, .coluna.ativa .coluna-mes { color: var(--tinta); font-weight: 680; }
.coluna.ativa { cursor: default; }
.legenda { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 14px; font-size: .78rem; color: var(--suave); }
.legenda span { display: inline-flex; align-items: center; gap: 6px; }
.legenda i { width: 8px; height: 8px; border-radius: 3px; }
.legenda .fixas { background: var(--fixas); } .legenda .parceladas { background: var(--parceladas); } .legenda .gastos { background: var(--gastos); }
.legenda .dica { margin-left: auto; }

/* ---------- Categorias (barras divergentes a partir do centro) ---------- */
.cat-sub { font-size: .84rem; margin-top: 2px; }
.eixo { display: flex; justify-content: space-between; margin-bottom: 4px; font-size: .72rem; font-weight: 600; }
.eixo span:first-child { color: var(--caiu); } .eixo span:last-child { color: var(--subiu); }
.categorias li { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; grid-template-areas: 'i t d' 'b b b'; column-gap: 12px; row-gap: 8px; align-items: center; padding: 12px 0; }
.categorias li + li { border-top: 1px solid var(--linha); }
.categorias li > :first-child { grid-area: i; }
.cat-texto { grid-area: t; display: grid; min-width: 0; }
.cat-nome { font-weight: 580; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cat-de { font-size: .78rem; color: var(--suave); }
.cat-dif { grid-area: d; font-size: .92rem; font-weight: 650; }
.subiu .cat-dif { color: var(--subiu); } .caiu .cat-dif { color: var(--caiu); }
.divergente { grid-area: b; position: relative; height: 8px; border-radius: 4px; background: var(--trilho); }
.divergente::after { content: ''; position: absolute; left: 50%; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; border-radius: 1px; background: color-mix(in srgb, var(--suave) 40%, transparent); }
.divergente i { position: absolute; top: 0; bottom: 0; border-radius: 4px; transition: width .9s cubic-bezier(.2, .8, .2, 1); }
.subiu .divergente i { left: 50%; background: var(--subiu); }
.caiu .divergente i { right: 50%; background: var(--caiu); }
.mais { margin-top: 6px; padding: 0; }

/* ---------- No geral ---------- */
.periodo { font-size: .84rem; text-align: right; }
.geral .cartao-topo h2 { flex: none; }
.campea { position: relative; display: grid; justify-items: start; gap: 2px; padding: 20px; border-radius: 18px; overflow: hidden; isolation: isolate;
  background: linear-gradient(140deg, var(--acento-suave), color-mix(in srgb, var(--parceladas) 10%, var(--cartao))); }
.campea::after { content: ''; position: absolute; z-index: -1; right: -40px; bottom: -60px; width: 180px; height: 180px; border-radius: 50%;
  border: 24px solid color-mix(in srgb, var(--acento) 10%, transparent); }
.campea > :first-child { margin-bottom: 10px; }
.campea-rotulo { font-size: .8rem; font-weight: 560; color: var(--suave); }
.campea-nome { font-size: 1.5rem; font-weight: 690; letter-spacing: -.03em; line-height: 1.15; }
.campea-valor { font-size: 1.1rem; font-weight: 640; color: var(--acento); }
.campea-barra { width: 100%; height: 8px; margin: 12px 0 6px; border-radius: 4px; background: color-mix(in srgb, var(--cartao) 70%, transparent); overflow: hidden; }
.campea-barra i { display: block; height: 100%; border-radius: 4px; background: var(--acento); transition: width 1s cubic-bezier(.2, .8, .2, 1); }
.campea-detalhe { font-size: .84rem; }
.campea-detalhe strong { color: var(--tinta); font-weight: 640; }
.ranking { margin-top: 8px; }
.ranking li { display: grid; grid-template-columns: 26px 32px minmax(0, 1fr) auto auto; grid-template-areas: 'p i n v c' '. . b b b'; column-gap: 10px; row-gap: 6px; align-items: center; padding: 11px 0; }
.ranking li + li { border-top: 1px solid var(--linha); }
.posicao { grid-area: p; font-size: .8rem; font-weight: 650; color: var(--suave); }
.ranking li > :nth-child(2) { grid-area: i; }
.rk-nome { grid-area: n; font-weight: 560; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rk-valor { grid-area: v; font-weight: 600; font-size: .92rem; }
.rk-parte { grid-area: c; font-size: .78rem; min-width: 32px; text-align: right; }
.rk-barra { grid-area: b; height: 5px; border-radius: 3px; background: var(--trilho); overflow: hidden; }
.rk-barra i { display: block; height: 100%; border-radius: 3px; background: color-mix(in srgb, var(--acento) 55%, var(--trilho)); transition: width .9s cubic-bezier(.2, .8, .2, 1); }
.totais-gerais { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; padding-top: 14px; border-top: 1px solid var(--linha); }
.totais-gerais dt { font-size: .78rem; color: var(--suave); }
.totais-gerais dd { font-weight: 640; }

.esqueleto { display: grid; gap: 14px; }
.esqueleto .cartao { height: 220px; animation: piscar 1.2s ease-in-out infinite alternate; }
@keyframes piscar { to { opacity: .5; } }
@media (prefers-reduced-motion: reduce) {
  .raia-trilho i, .pilha, .divergente i, .campea-barra i, .rk-barra i, .coluna-dica, .raia-trilho, .divergente, .rk-barra, .campea-barra, .campea::after { transition: none; }
}

@media (min-width: 720px) {
  .comparar { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: 'veredito veredito' 'evolucao evolucao' 'categorias geral'; gap: 18px; align-items: start; }
  .veredito { grid-area: veredito; padding: 30px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 36px; align-items: start; }
  .veredito > * { grid-column: 1; }
  .veredito .duelo { grid-column: 2; grid-row: 1 / span 3; align-self: center; margin: 0; gap: 14px; }
  .veredito .tipos, .veredito .extra { grid-column: 1 / -1; }
  .veredito.primeiro { grid-template-columns: 1fr; }
  .frase { font-size: 1.9rem; }
  .raia-trilho { height: 18px; border-radius: 9px; } .raia-trilho i { border-radius: 9px; }
  .tipos { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
  .tipos li { grid-template-columns: 1fr; grid-template-areas: 'n' 'v' 'd'; row-gap: 2px; padding: 14px 16px; }
  .tipos strong, .tipo-dif { text-align: left; }
  .tipo-nome { font-size: .76rem; } .tipos strong { font-size: 1.05rem; }
  .extra { grid-template-columns: repeat(4, auto); justify-content: start; column-gap: 40px; }
  .evolucao { grid-area: evolucao; padding: 26px; } .categorias { grid-area: categorias; padding: 26px; } .geral { grid-area: geral; padding: 26px; }
  .colunas { height: 260px; gap: 14px; }
}
@media (min-width: 1120px) {
  .comparar { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); grid-template-areas: 'veredito veredito' 'evolucao geral' 'categorias geral'; gap: 20px; }
  .frase { font-size: 2.5rem; }
  .geral { position: sticky; top: 24px; }
}
</style>
