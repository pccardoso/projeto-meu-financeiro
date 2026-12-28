<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import IconeCategoria from '../componentes/IconeCategoria.vue';
import { abrirAba, estado } from '../estado';
import { dinheiro, hoje, nomeMes } from '../formato';
import type { Edicao, Resumo } from '../tipos';

const { r } = defineProps<{ r: Resumo }>();

type Tipo = 'gastos' | 'fixas' | 'parceladas';
interface Item { id: string; tipo: Tipo; nome: string; categoria: string; detalhe: string; valor: number; editar: Edicao }
const TIPO_NOME: Record<Tipo, string> = { gastos: 'Gasto', fixas: 'Conta fixa', parceladas: 'Parcela' };

const ano = computed(() => +r.mes.slice(0, 4));
const mesNum = computed(() => +r.mes.slice(5, 7));
const ultimoDia = computed(() => new Date(ano.value, mesNum.value, 0).getDate());
const vazios = computed(() => new Date(ano.value, mesNum.value - 1, 1).getDay());
const hojeStr = hoje();
const diaHoje = computed(() => (hojeStr.startsWith(r.mes) ? +hojeStr.slice(8, 10) : 0));

// Distribui cada item no seu dia. Dia 31 num mês de 30 dias cai no último dia.
const porDia = computed(() => {
  const mapa = new Map<number, Item[]>();
  const semDia: Item[] = [];
  const por = (dia: number | null, it: Item) => {
    if (!dia) return void semDia.push(it);
    const d = Math.min(dia, ultimoDia.value);
    mapa.set(d, [...(mapa.get(d) ?? []), it]);
  };
  for (const g of r.gastos) por(g.data ? +g.data.slice(8, 10) : null,
    { id: `g${g.id}`, tipo: 'gastos', nome: g.descricao || g.categoria, categoria: g.categoria, detalhe: g.categoria, valor: g.valor, editar: { tipo: 'gasto', item: g } });
  // Sem dia próprio, fixas e parcelas usam o vencimento do cartão em que estão.
  const venc = (id: number | null) => r.carteiras.find((c) => c.id === id)?.diaVencimento ?? null;
  for (const f of r.fixas) por(f.dia ?? venc(f.carteiraId),
    { id: `f${f.id}`, tipo: 'fixas', nome: f.nome, categoria: f.categoria, detalhe: 'Conta fixa', valor: f.valor, editar: { tipo: 'fixa', item: f } });
  for (const p of r.parceladas) por(p.dia ?? venc(p.carteiraId),
    { id: `p${p.id}`, tipo: 'parceladas', nome: p.nome, categoria: p.categoria, detalhe: p.numero === p.total ? 'Última parcela' : `Parcela ${p.numero} de ${p.total}`, valor: p.valor, editar: { tipo: 'parcelada', item: p } });
  for (const l of mapa.values()) l.sort((a, b) => b.valor - a.valor);
  return { mapa, semDia };
});
// Faturas de cartão de crédito no dia do vencimento. Só avisam: o valor já está nos itens.
const faturas = computed(() => r.carteiras.filter((c) => c.tipo === 'credito' && c.diaVencimento && c.total > 0)
  .map((c) => ({ ...c, dia: Math.min(c.diaVencimento!, ultimoDia.value) })));
const faturasDia = (d: number) => faturas.value.filter((f) => f.dia === d);
const totalDia = (d: number) => (porDia.value.mapa.get(d) ?? []).reduce((s, i) => s + i.valor, 0);
const maiorDia = computed(() => Math.max(1, ...Array.from({ length: ultimoDia.value }, (_, i) => totalDia(i + 1))));
const tiposDoDia = (d: number) => [...new Set((porDia.value.mapa.get(d) ?? []).map((i) => i.tipo))];
const curto = (c: number) => (c >= 100000 ? `${(c / 100000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : Math.round(c / 100).toLocaleString('pt-BR'));

// Dia escolhido: hoje, se estiver no mês; senão o primeiro dia com algo.
const escolhido = ref(0);
function padrao() {
  const comAlgo = [...porDia.value.mapa.keys()].sort((a, b) => a - b)[0];
  escolhido.value = diaHoje.value || comAlgo || 1;
}
watch(() => r.mes, padrao, { immediate: true });
const itensDia = computed(() => porDia.value.mapa.get(escolhido.value) ?? []);
const dataEscolhida = computed(() => `${r.mes}-${String(escolhido.value).padStart(2, '0')}`);
const tituloDia = computed(() => new Date(ano.value, mesNum.value - 1, escolhido.value).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
const semana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const verSemDia = ref(false);
const totalSemDia = computed(() => porDia.value.semDia.reduce((s, i) => s + i.valor, 0));
const totalComDia = computed(() => [...porDia.value.mapa.values()].flat().reduce((s, i) => s + i.valor, 0));
</script>

<template>
  <div class="calendario">
    <section class="cartao grade-cartao" aria-label="Calendário do mês">
      <div class="legenda">
        <span><i class="gastos" />Gastos</span><span><i class="fixas" />Contas fixas</span><span><i class="parceladas" />Parcelas</span>
        <span class="legenda-total suave">Com dia: <strong class="num">{{ dinheiro(totalComDia) }}</strong></span>
      </div>
      <div class="semana" aria-hidden="true"><span v-for="s in semana" :key="s">{{ s }}</span></div>
      <div class="dias">
        <span v-for="n in vazios" :key="`v${n}`" class="vazio" aria-hidden="true" />
        <button v-for="d in ultimoDia" :key="d" class="dia" :class="{ hoje: d === diaHoje, escolhido: d === escolhido, tem: totalDia(d) > 0 }"
          :style="{ '--calor': totalDia(d) / maiorDia }" :aria-pressed="d === escolhido"
          :aria-label="`Dia ${d}${totalDia(d) ? `, ${dinheiro(totalDia(d))}` : ', nada'}`" @click="escolhido = d">
          <span class="numero">{{ d }}</span>
          <span v-for="f in faturasDia(d)" :key="f.id" class="fatura-marca" :style="{ '--c': f.cor }" :title="`Vence a fatura do ${f.nome}`" aria-hidden="true" />
          <span v-if="totalDia(d)" class="valor-dia num">{{ curto(totalDia(d)) }}</span>
          <span class="pontos" aria-hidden="true"><i v-for="t in tiposDoDia(d)" :key="t" :class="t" /></span>
          <ul class="mini" aria-hidden="true">
            <li v-for="it in (porDia.mapa.get(d) ?? []).slice(0, 2)" :key="it.id" :class="it.tipo">{{ it.nome }}</li>
            <li v-if="(porDia.mapa.get(d)?.length ?? 0) > 2" class="mais">+{{ porDia.mapa.get(d)!.length - 2 }}</li>
          </ul>
        </button>
      </div>
    </section>

    <aside class="painel-dia">
      <section class="cartao">
        <div class="cartao-topo dia-topo">
          <div>
            <h2 class="titulo-dia">{{ tituloDia }}</h2>
            <p class="suave">{{ itensDia.length ? `${itensDia.length} ${itensDia.length === 1 ? 'item' : 'itens'}` : 'Nada neste dia' }}</p>
          </div>
          <strong class="num total-dia">{{ dinheiro(totalDia(escolhido)) }}</strong>
        </div>
        <button v-for="f in faturasDia(escolhido)" :key="f.id" class="fatura" :style="{ '--c': f.cor }" @click="abrirAba('gastos', f.id)">
          <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12H3zM3 10h18M7 15h3" /></svg>
          <span><strong>Vence a fatura do {{ f.nome }}</strong><small>{{ dinheiro(f.total) }} em {{ nomeMes(r.mes) }}. Toque para ver os lançamentos.</small></span>
        </button>
        <ul class="itens-dia">
          <li v-for="it in itensDia" :key="it.id"><button @click="estado.edicao = it.editar">
            <IconeCategoria class="it-icone" :nome="it.categoria" :tamanho="38" />
            <span class="it-nome">{{ it.nome }}</span>
            <small class="it-sub"><i :class="it.tipo" />{{ TIPO_NOME[it.tipo] }}<template v-if="it.tipo !== 'fixas'">, {{ it.detalhe }}</template></small>
            <strong class="num it-valor">{{ dinheiro(it.valor) }}</strong>
          </button></li>
        </ul>
        <button class="botao simples" @click="estado.edicao = { tipo: 'gasto', data: dataEscolhida }">
          <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Lançar gasto no dia {{ escolhido }}
        </button>
      </section>

      <section v-if="porDia.semDia.length" class="cartao sem-dia">
        <button class="sem-dia-topo" :aria-expanded="verSemDia" @click="verSemDia = !verSemDia">
          <span><strong>{{ porDia.semDia.length }} sem dia definido</strong><small class="suave">Somam {{ dinheiro(totalSemDia) }} em {{ nomeMes(r.mes) }}</small></span>
          <svg class="icone" :class="{ aberto: verSemDia }" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <template v-if="verSemDia">
          <p class="suave dica">Abra cada item e preencha o dia{{ porDia.semDia.some((i) => i.tipo !== 'gastos') ? ' do vencimento' : '' }} para ele aparecer no calendário.</p>
          <ul class="itens-dia">
            <li v-for="it in porDia.semDia" :key="it.id"><button @click="estado.edicao = it.editar">
              <IconeCategoria class="it-icone" :nome="it.categoria" :tamanho="34" />
              <span class="it-nome">{{ it.nome }}</span>
              <small class="it-sub"><i :class="it.tipo" />{{ TIPO_NOME[it.tipo] }}</small>
              <strong class="num it-valor">{{ dinheiro(it.valor) }}</strong>
            </button></li>
          </ul>
        </template>
      </section>
    </aside>
  </div>
</template>

<style scoped>
.calendario { display: grid; gap: 14px; }
.gastos { --tipo: var(--gastos); } .fixas { --tipo: var(--fixas); } .parceladas { --tipo: var(--parceladas); }

/* ---------- Grade ---------- */
.grade-cartao { padding: 14px 10px 10px; }
.legenda { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding: 0 6px 12px; font-size: .78rem; color: var(--suave); }
.legenda span { display: inline-flex; align-items: center; gap: 6px; }
.legenda i { width: 8px; height: 8px; border-radius: 50%; background: var(--tipo); }
.legenda-total { margin-left: auto; } .legenda-total strong { color: var(--tinta); font-weight: 620; }
.semana, .dias { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.semana span { padding: 4px 0 8px; text-align: center; font-size: .72rem; font-weight: 560; color: var(--suave); }
.dia { position: relative; display: flex; flex-direction: column; align-items: center; gap: 1px; min-height: 58px; padding: 6px 2px 5px; border-radius: 12px;
  background: color-mix(in srgb, var(--acento) calc(var(--calor) * 16%), transparent); transition: background .15s, box-shadow .15s; }
.dia:hover { box-shadow: 0 0 0 1px var(--linha) inset; }
.numero { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; font-size: .82rem; font-weight: 560; }
.hoje .numero { background: var(--acento); color: var(--sobre-acento); font-weight: 680; }
.escolhido { box-shadow: 0 0 0 2px var(--acento) inset !important; }
.valor-dia { font-size: .66rem; font-weight: 620; color: var(--tinta); }
.pontos { display: flex; gap: 3px; margin-top: auto; padding-top: 2px; }
.pontos i { width: 5px; height: 5px; border-radius: 50%; background: var(--tipo); }
.mini { display: none; }

.fatura-marca { position: absolute; top: 5px; left: 5px; width: 7px; height: 7px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 2px var(--cartao); }

/* ---------- Painel do dia ---------- */
.fatura { display: flex; gap: 12px; align-items: center; width: 100%; margin-bottom: 12px; padding: 12px 14px; border-radius: 14px; text-align: left; color: #fff;
  background: linear-gradient(135deg, var(--c), color-mix(in srgb, var(--c) 60%, #0b1020)); }
.fatura span { display: grid; gap: 2px; } .fatura strong { font-weight: 620; font-size: .92rem; } .fatura small { font-size: .78rem; opacity: .85; }
.painel-dia { display: grid; gap: 14px; align-content: start; }
.dia-topo { align-items: flex-start; }
.titulo-dia { font-size: 1.05rem; } .titulo-dia::first-letter { text-transform: uppercase; }
.dia-topo .suave { font-size: .84rem; margin-top: 2px; }
.total-dia { font-size: 1.2rem; font-weight: 650; letter-spacing: -.02em; }
.itens-dia { margin-bottom: 14px; }
.itens-dia li + li { border-top: 1px solid var(--linha); }
.itens-dia button { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: 'i n v' 'i s v'; column-gap: 12px; align-items: center;
  width: 100%; padding: 10px 0; text-align: left; }
.itens-dia button:hover .it-nome { color: var(--acento); }
.it-icone { grid-area: i; }
.it-nome { grid-area: n; font-weight: 560; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color .15s; }
.it-sub { grid-area: s; display: flex; align-items: center; gap: 6px; font-size: .8rem; color: var(--suave); }
.it-sub i { width: 7px; height: 7px; border-radius: 50%; background: var(--tipo); flex: none; }
.it-valor { grid-area: v; font-weight: 620; }

.sem-dia { padding: 0; overflow: hidden; }
.sem-dia-topo { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 18px 20px; text-align: left; }
.sem-dia-topo span { display: grid; gap: 2px; } .sem-dia-topo small { font-size: .82rem; }
.sem-dia-topo .icone { color: var(--suave); transition: transform .2s; } .sem-dia-topo .icone.aberto { transform: rotate(180deg); }
.sem-dia .dica { padding: 0 20px 6px; font-size: .84rem; }
.sem-dia .itens-dia { padding: 0 20px; margin-bottom: 8px; }

/* ---------- Tablet: células maiores, com os nomes ---------- */
@media (min-width: 720px) {
  .calendario { gap: 18px; }
  .grade-cartao { padding: 20px 18px 18px; }
  .legenda { font-size: .84rem; padding-bottom: 16px; }
  .semana span { text-align: left; padding-left: 8px; font-size: .78rem; }
  .dias { gap: 6px; }
  .dia { align-items: stretch; min-height: 104px; padding: 8px; border-radius: 14px; border: 1px solid var(--linha); text-align: left; }
  .numero { width: 26px; height: 26px; font-size: .86rem; }
  .valor-dia { position: absolute; top: 11px; right: 9px; font-size: .74rem; }
  .fatura-marca { top: auto; bottom: 8px; left: auto; right: 8px; width: 9px; height: 9px; }
  .pontos { display: none; }
  .mini { display: grid; gap: 3px; margin-top: 6px; }
  .mini li { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 2px 6px; border-radius: 6px; font-size: .7rem; font-weight: 540;
    color: color-mix(in srgb, var(--tipo) 75%, var(--tinta)); background: color-mix(in srgb, var(--tipo) 13%, var(--cartao)); }
  .mini .mais { background: none; color: var(--suave); padding: 0 6px; }
  .painel-dia > .cartao:not(.sem-dia) { padding: 24px; }
  .sem-dia-topo { padding: 20px 24px; }
}

/* ---------- Desktop: grade + painel do dia ao lado ---------- */
@media (min-width: 1120px) {
  .calendario { grid-template-columns: minmax(0, 1fr) 340px; align-items: start; gap: 20px; }
  .painel-dia { position: sticky; top: 24px; }
  .dia { min-height: 112px; }
}
</style>
