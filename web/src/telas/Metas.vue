<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import CampoDinheiro from '../componentes/CampoDinheiro.vue';
import IconeCategoria from '../componentes/IconeCategoria.vue';
import { api, avisar, carregar, estado } from '../estado';
import { CATEGORIAS, dinheiro, mesAno, nomeMes } from '../formato';
import type { MetaResumo, Resumo } from '../tipos';

const { r } = defineProps<{ r: Resumo }>();

/* ---------- Metas ---------- */
const totalGuardado = computed(() => r.metas.reduce((t, m) => t + m.guardado, 0));
const pct = (m: MetaResumo) => Math.min(100, Math.round((m.guardado / m.alvo) * 100));
const ANEL = 2 * Math.PI * 26;

/* ---------- Limites por categoria ---------- */
const gastoDe = (c: string) => r.categorias.find((x) => x.nome === c)?.valor ?? 0;
const limiteDe = (c: string) => r.limites.find((l) => l.categoria === c)?.valor ?? 0;
const linhas = computed(() => {
  const nomes = [...new Set([...r.limites.map((l) => l.categoria), ...r.categorias.map((c) => c.nome), ...CATEGORIAS])];
  return nomes.map((nome) => ({ nome, gasto: gastoDe(nome), limite: limiteDe(nome) }))
    .sort((a, b) => (b.limite ? 1 : 0) - (a.limite ? 1 : 0) || b.gasto - a.gasto);
});
const nivel = (gasto: number, limite: number) => (!limite ? '' : gasto > limite ? 'estourou' : gasto >= limite * 0.8 ? 'alerta' : 'ok');
const comLimite = computed(() => r.limites.length);
const estourados = computed(() => r.limites.filter((l) => l.gasto > l.valor).length);

const editando = ref(''), valor = ref(0), ocupado = ref(false), erro = ref('');
async function editar(nome: string) {
  editando.value = nome; valor.value = limiteDe(nome) || Math.ceil(gastoDe(nome) / 5000) * 5000 || 20000; erro.value = '';
  await nextTick(); (document.querySelector('.editor input') as HTMLInputElement | null)?.focus();
}
async function salvar(nome: string, v: number) {
  ocupado.value = true; erro.value = '';
  try { await api(`limites/${encodeURIComponent(nome)}`, 'PUT', { valor: v }); editando.value = ''; avisar(v ? 'Limite salvo' : 'Limite removido'); await carregar(); }
  catch (e) { erro.value = (e as Error).message; }
  finally { ocupado.value = false; }
}
</script>

<template>
  <div class="metas">
    <section class="bloco">
      <div class="bloco-topo">
        <div><h2>Metas de economia</h2><p class="suave">{{ r.metas.length ? `${dinheiro(totalGuardado)} guardados em ${r.metas.length} ${r.metas.length === 1 ? 'meta' : 'metas'}` : 'Separe dinheiro para seus objetivos.' }}</p></div>
        <button class="novo" @click="estado.editarMeta = {}"><svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Nova meta</button>
      </div>
      <div v-if="r.metas.length" class="grade-metas">
        <button v-for="m in r.metas" :key="m.id" class="cartao meta" :style="{ '--c': m.cor }" @click="estado.editarMeta = { item: m }">
          <figure class="anel" aria-hidden="true">
            <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" class="trilho" /><circle cx="32" cy="32" r="26" class="feito" :stroke-dasharray="`${(pct(m) / 100) * ANEL} ${ANEL}`" /></svg>
            <figcaption class="num">{{ pct(m) }}%</figcaption>
          </figure>
          <span class="meta-nome">{{ m.nome }}</span>
          <span class="meta-valores num"><strong>{{ dinheiro(m.guardado) }}</strong> de {{ dinheiro(m.alvo) }}</span>
          <span class="meta-dica">
            <template v-if="!m.falta">Meta alcançada!</template>
            <template v-else-if="m.porMes && m.prazo">Guarde {{ dinheiro(m.porMes) }}/mês até {{ mesAno(m.prazo) }}</template>
            <template v-else>Faltam {{ dinheiro(m.falta) }}</template>
          </span>
        </button>
      </div>
      <button v-else class="vazio-meta" @click="estado.editarMeta = {}">
        <strong>Crie sua primeira meta</strong><span class="suave">Reserva de emergência, viagem, quitar um empréstimo… O app calcula quanto guardar por mês.</span>
      </button>
    </section>

    <section class="bloco">
      <div class="bloco-topo">
        <div><h2>Limites por categoria</h2>
          <p class="suave">{{ comLimite ? `${comLimite} com limite em ${nomeMes(r.mes)}${estourados ? `, ${estourados} ${estourados === 1 ? 'passou' : 'passaram'} do teto` : ''}.` : 'Defina um teto mensal e acompanhe quanto já usou.' }}</p></div>
      </div>
      <ul class="cartao limites">
        <li v-for="l in linhas" :key="l.nome" :class="nivel(l.gasto, l.limite)">
          <IconeCategoria :nome="l.nome" :tamanho="36" class="lim-icone" />
          <span class="lim-nome">{{ l.nome }}</span>
          <span class="lim-valores num"><strong>{{ dinheiro(l.gasto) }}</strong><template v-if="l.limite"> de {{ dinheiro(l.limite) }}</template></span>
          <div v-if="l.limite" class="barra"><i :style="{ width: `${Math.min(100, (l.gasto / l.limite) * 100)}%` }" /></div>
          <form v-if="editando === l.nome" class="editor" @submit.prevent="salvar(l.nome, valor)">
            <CampoDinheiro v-model="valor" />
            <button class="botao" :disabled="ocupado">Salvar</button>
            <button v-if="l.limite" type="button" class="botao perigo" :disabled="ocupado" @click="salvar(l.nome, 0)">Tirar limite</button>
            <button type="button" class="botao simples" @click="editando = ''">Cancelar</button>
            <p v-if="erro" class="erro">{{ erro }}</p>
          </form>
          <button v-else class="link lim-acao" @click="editar(l.nome)">{{ l.limite ? 'Mudar' : 'Definir limite' }}</button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.metas { display: grid; gap: 26px; }
.bloco-topo { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.bloco-topo h2 { font-size: 1.15rem; } .bloco-topo .suave { font-size: .86rem; margin-top: 2px; }
.novo { display: inline-flex; align-items: center; gap: 6px; min-height: 42px; padding: 0 14px; border-radius: 12px; font-weight: 600; font-size: .9rem;
  color: var(--acento); background: var(--acento-suave); white-space: nowrap; }

.grade-metas { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px; }
.meta { display: grid; justify-items: start; gap: 4px; text-align: left; transition: border-color .15s, transform .15s; }
.meta:hover { border-color: var(--c); }
.anel { position: relative; width: 64px; height: 64px; margin-bottom: 8px; }
.anel svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.anel circle { fill: none; stroke-width: 7; stroke-linecap: round; }
.anel .trilho { stroke: var(--trilho); } .anel .feito { stroke: var(--c); }
.anel figcaption { position: absolute; inset: 0; display: grid; place-items: center; font-size: .82rem; font-weight: 650; }
.meta-nome { font-weight: 620; }
.meta-valores { font-size: .84rem; color: var(--suave); } .meta-valores strong { color: var(--tinta); font-weight: 620; }
.meta-dica { margin-top: 6px; padding: 4px 8px; border-radius: 8px; font-size: .76rem; font-weight: 560; color: var(--c); background: color-mix(in srgb, var(--c) 11%, var(--cartao)); }
.vazio-meta { display: grid; gap: 6px; width: 100%; padding: 26px; border-radius: var(--raio); border: 1.5px dashed color-mix(in srgb, var(--suave) 40%, var(--linha)); text-align: left; }
.vazio-meta:hover { border-color: var(--acento); background: var(--acento-suave); }
.vazio-meta .suave { font-size: .88rem; }

.limites { padding: 4px 18px; }
.limites li { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; grid-template-areas: 'i n a' 'i v a' 'i b b' 'e e e'; column-gap: 12px; align-items: center; padding: 12px 0; --nivel: var(--acento); }
.limites li + li { border-top: 1px solid var(--linha); }
.limites li.alerta { --nivel: var(--gastos); } .limites li.estourou { --nivel: var(--negativo); }
.lim-icone { grid-area: i; align-self: start; }
.lim-nome { grid-area: n; font-weight: 560; }
.lim-valores { grid-area: v; font-size: .84rem; color: var(--suave); } .lim-valores strong { color: var(--tinta); font-weight: 600; }
.estourou .lim-valores strong { color: var(--negativo); }
.barra { grid-area: b; height: 6px; margin-top: 7px; border-radius: 3px; background: var(--trilho); overflow: hidden; }
.barra i { display: block; height: 100%; border-radius: 3px; background: var(--nivel); }
.lim-acao { grid-area: a; }
.editor { grid-area: e; display: grid; grid-template-columns: 1fr; gap: 8px; margin-top: 12px; }
.editor .botao { min-height: 44px; }

@media (min-width: 720px) {
  .grade-metas { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
  .meta { padding: 22px; }
  .limites { padding: 6px 24px; }
  .editor { grid-template-columns: minmax(180px, 1fr) auto auto auto; align-items: center; }
  .editor .botao { width: auto; }
  .editor .erro { grid-column: 1 / -1; }
}
@media (min-width: 1120px) {
  .metas { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; gap: 24px; }
  .grade-metas { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
