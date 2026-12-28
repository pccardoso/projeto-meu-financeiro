<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { api, avisar, carregar, estado, lembrarCarteira, ultimaCarteira } from '../estado';
import { CATEGORIAS, dinheiro, hoje, mesAno, nomeMes, somarMes } from '../formato';
import type { Edicao, Tipo } from '../tipos';
import CampoDinheiro from './CampoDinheiro.vue';
import IconeCarteira from './IconeCarteira.vue';
import IconeCategoria from './IconeCategoria.vue';

const { edicao, mes } = defineProps<{ edicao: Edicao; mes: string }>();
const emit = defineEmits<{ fechar: [] }>();
const TIPOS: { id: Tipo; nome: string }[] = [
  { id: 'gasto', nome: 'Gasto' }, { id: 'parcelada', nome: 'Parcelado' }, { id: 'fixa', nome: 'Conta fixa' }, { id: 'extra', nome: 'Entrou' },
];
const tipo = ref<Tipo>(edicao.tipo);
const COR: Record<Tipo, string> = { gasto: 'var(--gastos)', parcelada: 'var(--parceladas)', fixa: 'var(--fixas)', extra: 'var(--entradas)' };
const item = edicao.item;
const f = reactive({
  valor: 0, nome: '', loja: '', categoria: edicao.tipo === 'gasto' ? 'Fastfood' : 'Moradia',
  data: hoje().startsWith(mes) ? hoje() : '', mesRef: mes, parcela: 1, total: 2, minhaParte: 100, alcance: 'mes' as 'mes' | 'frente', dia: '' as number | '',
  carteiraId: null as number | null,
});
const carteiras = computed(() => (estado.resumo?.carteiras ?? []).filter((c) => c.ativa || c.id === f.carteiraId));
// Novo lançamento já vem com o último cartão usado.
if (!edicao.item) { const u = ultimaCarteira(); f.carteiraId = estado.resumo?.carteiras.some((c) => c.id === u && c.ativa) ? u : null; }
if (edicao.tipo === 'gasto' && edicao.data) f.data = edicao.data;
if (item) {
  if ('dia' in item) f.dia = item.dia ?? '';
  if ('carteiraId' in item) f.carteiraId = item.carteiraId;
  if ('descricao' in item) Object.assign(f, { nome: item.descricao, valor: item.valor });
  else Object.assign(f, { nome: item.nome, valor: 'valorFatura' in item ? item.valorFatura : item.valor });
  if ('categoria' in item) f.categoria = item.categoria;
  if ('data' in item) f.data = item.data ?? '';
  // Mostra a parcela do mês aberto. mesRef e parcela andam juntos.
  if ('numero' in item) Object.assign(f, { loja: item.loja ?? '', parcela: item.parcela, total: item.total, minhaParte: item.minhaParte, mesRef: item.mesRef });
}
const categorias = computed(() => (CATEGORIAS.includes(f.categoria) ? CATEGORIAS : [f.categoria, ...CATEGORIAS]));
const titulo = computed(() => (item ? `Editar ${{ gasto: 'gasto', parcelada: 'compra', fixa: 'conta fixa', extra: 'entrada' }[tipo.value]}` : 'Lançar'));
const soNoMes = computed(() => !!item && tipo.value === 'fixa' && f.alcance === 'mes');
const ultimoDia = new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0).getDate();

const erro = ref(''), ocupado = ref(false), confirmando = ref(false);
async function executar(acao: () => Promise<unknown>, aviso: string) {
  if (ocupado.value) return;
  ocupado.value = true; erro.value = '';
  try { await acao(); emit('fechar'); avisar(aviso); await carregar(mes); }
  catch (e) { erro.value = (e as Error).message; }
  finally { ocupado.value = false; }
}
function salvar() {
  if (!f.valor && !soNoMes.value) { erro.value = 'Digite o valor.'; return; }
  const rota = { gasto: 'gastos', parcelada: 'parceladas', fixa: 'fixas', extra: 'extras' }[tipo.value];
  const corpo = {
    gasto: { mes, data: f.data || null, descricao: f.nome, categoria: f.categoria, valor: f.valor, carteiraId: f.carteiraId },
    extra: { mes, descricao: f.nome, valor: f.valor },
    fixa: { nome: f.nome, categoria: f.categoria, valor: f.valor, aPartirDe: mes, dia: f.dia || null, carteiraId: f.carteiraId },
    parcelada: { nome: f.nome, loja: f.loja || null, categoria: f.categoria, mesRef: f.mesRef, parcela: f.parcela, total: f.total, valorFatura: f.valor, minhaParte: f.minhaParte, dia: f.dia || null, carteiraId: f.carteiraId },
  }[tipo.value];
  if (tipo.value !== 'extra') lembrarCarteira(f.carteiraId);
  void executar(() => (soNoMes.value ? api(`fixas/${item!.id}/mes/${mes}`, 'PUT', { valor: f.valor }) : item ? api(`${rota}/${item.id}`, 'PUT', corpo) : api(rota, 'POST', corpo)), 'Salvo');
}
function excluir() {
  if (!confirmando.value) { confirmando.value = true; return; }
  const rota = { gasto: 'gastos', parcelada: 'parceladas', fixa: 'fixas', extra: 'extras' }[tipo.value];
  void executar(() => api(tipo.value === 'fixa' ? `fixas/${item!.id}/mes/${mes}` : `${rota}/${item!.id}`, 'DELETE'), tipo.value === 'fixa' ? 'Conta encerrada' : 'Excluído');
}
const textoExcluir = computed(() => tipo.value === 'fixa'
  ? (confirmando.value ? 'Toque de novo para encerrar' : `Encerrar a partir de ${nomeMes(mes)}`)
  : (confirmando.value ? 'Toque de novo para excluir' : tipo.value === 'parcelada' ? 'Excluir a compra de todos os meses' : 'Excluir'));

const janela = ref<HTMLDialogElement>();
onMounted(() => janela.value!.showModal());
</script>

<template>
  <dialog ref="janela" :style="{ '--cor': COR[tipo] }" aria-labelledby="titulo-form" @close="emit('fechar')" @click.self="janela!.close()">
    <form novalidate @submit.prevent="salvar">
      <div class="topo">
        <i class="alca" aria-hidden="true" />
        <h2 id="titulo-form">{{ titulo }}</h2>
        <button type="button" class="fechar" aria-label="Fechar" @click="janela!.close()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      </div>
      <div class="corpo">
        <div v-if="!item" class="tipos" role="group" aria-label="O que você quer lançar">
          <button v-for="t in TIPOS" :key="t.id" type="button" :aria-pressed="tipo === t.id" :style="{ '--cor-tipo': COR[t.id] }" @click="tipo = t.id">{{ t.nome }}</button>
        </div>

        <label class="campo"><span>{{ tipo === 'parcelada' ? 'Valor de cada parcela' : 'Valor' }}</span><CampoDinheiro v-model="f.valor" grande /></label>

        <fieldset v-if="item && tipo === 'fixa'" class="tipos dois">
          <legend>Esse valor vale para</legend>
          <button type="button" :aria-pressed="f.alcance === 'mes'" @click="f.alcance = 'mes'">Só {{ nomeMes(mes) }}</button>
          <button type="button" :aria-pressed="f.alcance === 'frente'" @click="f.alcance = 'frente'">{{ nomeMes(mes) }} em diante</button>
        </fieldset>

        <template v-if="!soNoMes">
          <label class="campo"><span>{{ tipo === 'extra' ? 'De onde veio' : 'O que foi' }}</span><input v-model="f.nome" maxlength="80" autocomplete="off" enterkeyhint="done" /></label>
          <fieldset v-if="tipo !== 'extra'" class="campo categorias">
            <legend>Categoria</legend>
            <div class="grade-cat">
              <button v-for="c in categorias" :key="c" type="button" :aria-pressed="f.categoria === c" @click="f.categoria = c">
                <IconeCategoria :nome="c" :tamanho="34" /><span>{{ c }}</span>
              </button>
            </div>
          </fieldset>
        </template>

        <fieldset v-if="!soNoMes && tipo !== 'extra'" class="campo pago-com">
          <legend>Pago com</legend>
          <div v-if="carteiras.length" class="carteiras">
            <button v-for="c in carteiras" :key="c.id" type="button" :aria-pressed="f.carteiraId === c.id" :style="{ '--c': c.cor }" @click="f.carteiraId = c.id">
              <IconeCarteira :tipo="c.tipo" :tamanho="26" /><span>{{ c.nome }}</span></button>
            <button type="button" :aria-pressed="f.carteiraId === null" @click="f.carteiraId = null"><span>Nenhum</span></button>
          </div>
          <small v-else>Cadastre seus cartões e contas na tela Carteira para escolher aqui.</small>
        </fieldset>
        <label v-if="!soNoMes && (tipo === 'fixa' || tipo === 'parcelada')" class="campo"><span>Dia do vencimento (opcional)</span>
          <input v-model.number="f.dia" type="number" inputmode="numeric" min="1" max="31" placeholder="Ex.: 10" />
          <small>Com o dia, {{ tipo === 'fixa' ? 'a conta' : 'a parcela' }} aparece no calendário. Sem ele, vale o vencimento do cartão.</small></label>
        <label v-if="tipo === 'gasto'" class="campo"><span>Dia (opcional)</span><input v-model="f.data" type="date" :min="`${mes}-01`" :max="`${mes}-${ultimoDia}`" /></label>

        <template v-if="tipo === 'parcelada'">
          <div class="lado">
            <label class="campo"><span>Parcela</span><input v-model.number="f.parcela" type="number" inputmode="numeric" min="1" /></label>
            <label class="campo"><span>De</span><input v-model.number="f.total" type="number" inputmode="numeric" min="1" /></label>
            <label class="campo"><span>Sua parte (%)</span><input v-model.number="f.minhaParte" type="number" inputmode="numeric" min="1" max="100" /></label>
          </div>
          <label class="campo"><span>Mês dessa parcela</span><input v-model="f.mesRef" type="month" />
            <small v-if="f.total >= f.parcela && f.mesRef">Termina em {{ mesAno(somarMes(f.mesRef, f.total - f.parcela)) }}. Faltam {{ dinheiro(Math.round(f.valor * f.minhaParte / 100) * (f.total - f.parcela + 1)) }} a partir dela.</small></label>
          <label class="campo"><span>Nome na fatura (opcional)</span><input v-model="f.loja" maxlength="80" autocomplete="off" /></label>
        </template>
      </div>

      <div class="acoes">
        <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
        <button class="botao" :disabled="ocupado">{{ ocupado ? 'Salvando…' : 'Salvar' }}</button>
        <button v-if="item" type="button" class="botao perigo" :class="{ confirmando }" :disabled="ocupado" @click="excluir">{{ textoExcluir }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
dialog { width: 100%; max-width: 560px; max-height: 94dvh; margin: auto auto 0; padding: 0; border: 0; border-radius: 28px 28px 0 0;
  background: var(--cartao); color: var(--tinta); overscroll-behavior: contain; box-shadow: var(--sombra-alta); animation: subir .3s cubic-bezier(.2, .8, .2, 1); }
dialog::backdrop { background: rgb(15 23 42 / .38); backdrop-filter: blur(4px); animation: surgir .2s ease; }
@keyframes subir { from { transform: translateY(60px); opacity: .5; } }
@keyframes surgir { from { opacity: 0; } }
@keyframes entrar-lado { from { transform: translateX(60px); opacity: .5; } }
form { display: flex; flex-direction: column; min-height: 100%; }
.topo { position: sticky; top: 0; z-index: 1; display: flex; justify-content: space-between; align-items: center; padding: 22px 20px 12px; background: var(--cartao); }
.alca { position: absolute; top: 8px; left: 50%; width: 38px; height: 5px; margin-left: -19px; border-radius: 3px; background: var(--linha); }
h2 { font-size: 1.3rem; font-weight: 660; letter-spacing: -.025em; }
.fechar { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 12px; background: var(--trilho); color: var(--suave); transition: color .15s; }
.fechar:hover { color: var(--tinta); }
.fechar svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
.corpo { display: grid; gap: 18px; padding: 6px 20px 4px; }
.acoes { display: grid; gap: 6px; padding: 18px 20px calc(env(safe-area-inset-bottom) + 18px); }
.perigo.confirmando { background: color-mix(in srgb, var(--negativo) 12%, transparent); }
.tipos { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 4px; border: 1px solid var(--linha); margin: 0; border-radius: 16px; background: var(--trilho); }
.tipos.dois { grid-template-columns: 1fr 1fr; }
legend { float: left; width: 100%; font-weight: 560; font-size: .9rem; margin-bottom: 8px; padding: 0; }
.tipos.dois:has(legend) { background: none; border: 0; padding: 0; gap: 8px; }
.tipos button { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 0 4px; border-radius: 12px; font-size: .86rem; font-weight: 560;
  color: var(--suave); transition: background .15s, color .15s; }
.tipos button::first-letter { text-transform: uppercase; }
.tipos button[aria-pressed='true'] { background: var(--cartao); color: var(--tinta); font-weight: 640; box-shadow: var(--sombra); }
.tipos:not(.dois) button[aria-pressed='true']::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--cor-tipo); }
.tipos.dois button { min-height: 46px; border: 1px solid var(--linha); background: var(--cartao); }
.tipos.dois button[aria-pressed='true'] { border-color: var(--acento); color: var(--acento); box-shadow: 0 0 0 3px var(--acento-suave); }
.categorias { border: 0; padding: 0; margin: 0; min-width: 0; }
.categorias legend { margin-bottom: 7px; }
.grade-cat { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 6px; max-height: 236px; overflow-y: auto; padding: 2px;
  margin: -2px; scrollbar-width: thin; }
.grade-cat button { display: grid; justify-items: center; gap: 5px; padding: 10px 4px 8px; border-radius: 14px; border: 1px solid var(--linha); background: var(--cartao);
  font-size: .74rem; font-weight: 540; line-height: 1.2; text-align: center; color: var(--suave); transition: border-color .15s, background .15s, color .15s; }
.grade-cat button:hover { border-color: color-mix(in srgb, var(--suave) 45%, var(--linha)); }
.grade-cat button[aria-pressed='true'] { border-color: var(--acento); color: var(--tinta); font-weight: 620; background: var(--acento-suave); box-shadow: 0 0 0 1px var(--acento) inset; }
.lado { display: grid; grid-template-columns: 1fr 1fr 1.3fr; gap: 10px; }
.pago-com { border: 0; padding: 0; margin: 0; min-width: 0; }
.pago-com legend { float: left; width: 100%; font-weight: 560; font-size: .9rem; margin-bottom: 7px; padding: 0; }
.carteiras { display: flex; flex-wrap: wrap; gap: 6px; }
.carteiras button { display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 12px 0 8px; border-radius: 12px; border: 1px solid var(--linha);
  font-size: .85rem; font-weight: 540; color: var(--suave); }
.carteiras button:last-child { padding-left: 12px; }
.carteiras button[aria-pressed='true'] { border-color: var(--acento); color: var(--tinta); font-weight: 620; background: var(--acento-suave); box-shadow: 0 0 0 1px var(--acento) inset; }
.carteiras button :deep(.icone-carteira) { color: var(--c, var(--acento)); background: color-mix(in srgb, var(--c, var(--acento)) 14%, var(--cartao)); }

/* Tablet e desktop: gaveta lateral */
@media (min-width: 720px) {
  dialog { max-width: 460px; height: calc(100dvh - 24px); max-height: none; margin: 12px 12px 12px auto; border-radius: 26px; animation-name: entrar-lado; }
  .alca { display: none; }
  .topo { padding: 26px 28px 12px; }
  h2 { font-size: 1.5rem; }
  .corpo { padding: 8px 28px 4px; gap: 20px; }
  .acoes { margin-top: auto; padding: 22px 28px 26px; }
}
</style>
