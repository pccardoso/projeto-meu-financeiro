<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { api, avisar, carregar } from '../estado';
import { CORES, TIPOS_CARTEIRA } from '../formato';
import type { Carteira, TipoCarteira } from '../tipos';
import CampoDinheiro from './CampoDinheiro.vue';
import IconeCarteira from './IconeCarteira.vue';
import Janela from './Janela.vue';

const { item } = defineProps<{ item?: Carteira }>();
const emit = defineEmits<{ fechar: [] }>();
const f = reactive({
  nome: item?.nome ?? '', tipo: (item?.tipo ?? 'credito') as TipoCarteira, cor: item?.cor ?? CORES[0],
  diaVencimento: (item?.diaVencimento ?? '') as number | '', diaFechamento: (item?.diaFechamento ?? '') as number | '',
  limite: item?.limite ?? 0, ativa: item?.ativa ?? true,
});
const credito = computed(() => f.tipo === 'credito');
const temVencimento = computed(() => f.tipo !== 'dinheiro');
const janela = ref<InstanceType<typeof Janela>>();
const erro = ref(''), ocupado = ref(false), confirmando = ref(false);

async function executar(acao: () => Promise<unknown>, aviso: string) {
  if (ocupado.value) return;
  ocupado.value = true; erro.value = '';
  try { await acao(); janela.value?.fechar(); avisar(aviso); await carregar(); }
  catch (e) { erro.value = (e as Error).message; }
  finally { ocupado.value = false; }
}
function salvar() {
  const corpo = {
    nome: f.nome, tipo: f.tipo, cor: f.cor, ativa: f.ativa,
    diaVencimento: temVencimento.value ? f.diaVencimento || null : null,
    diaFechamento: credito.value ? f.diaFechamento || null : null,
    limite: credito.value && f.limite ? f.limite : null,
  };
  void executar(() => (item ? api(`carteiras/${item.id}`, 'PUT', corpo) : api('carteiras', 'POST', corpo)), 'Salvo');
}
function excluir() {
  if (!confirmando.value) { confirmando.value = true; return; }
  void executar(() => api(`carteiras/${item!.id}`, 'DELETE'), 'Excluído');
}
</script>

<template>
  <Janela ref="janela" :titulo="item ? 'Editar cartão ou conta' : 'Novo cartão ou conta'" @fechar="emit('fechar')" @enviar="salvar">
    <div class="previa" :style="{ '--c': f.cor }" aria-hidden="true">
      <IconeCarteira :tipo="f.tipo" claro />
      <span class="previa-nome">{{ f.nome || 'Nome do cartão' }}</span>
      <span class="previa-tipo">{{ TIPOS_CARTEIRA.find((t) => t.id === f.tipo)?.nome }}</span>
    </div>

    <label class="campo"><span>Nome</span><input v-model="f.nome" maxlength="60" autocomplete="off" placeholder="Ex.: Nubank, Itaú, Fiado do mercado" /></label>

    <fieldset class="campo grupo">
      <legend>Tipo</legend>
      <div class="opcoes">
        <button v-for="t in TIPOS_CARTEIRA" :key="t.id" type="button" :aria-pressed="f.tipo === t.id" @click="f.tipo = t.id">
          <IconeCarteira :tipo="t.id" /><span>{{ t.nome }}</span>
        </button>
      </div>
    </fieldset>

    <div v-if="temVencimento" class="lado">
      <label class="campo"><span>{{ credito ? 'Vence no dia' : 'Paga no dia' }}</span>
        <input v-model.number="f.diaVencimento" type="number" inputmode="numeric" min="1" max="31" placeholder="Ex.: 10" /></label>
      <label v-if="credito" class="campo"><span>Fecha no dia</span>
        <input v-model.number="f.diaFechamento" type="number" inputmode="numeric" min="1" max="31" placeholder="Ex.: 3" /></label>
    </div>
    <label v-if="credito" class="campo"><span>Limite do cartão (opcional)</span><CampoDinheiro v-model="f.limite" />
      <small>Com o limite, o app mostra quanto dele as parcelas e os gastos já ocupam.</small></label>

    <fieldset class="campo grupo">
      <legend>Cor</legend>
      <div class="cores">
        <button v-for="c in CORES" :key="c" type="button" :style="{ background: c }" :aria-pressed="f.cor === c" :aria-label="`Cor ${c}`" @click="f.cor = c" />
      </div>
    </fieldset>

    <label v-if="item" class="alternar"><input v-model="f.ativa" type="checkbox" /><span>Em uso</span>
      <small>Desmarque quando não usar mais. Os lançamentos antigos continuam ligados a ele.</small></label>

    <template #acoes>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
      <button class="botao" :disabled="ocupado">{{ ocupado ? 'Salvando…' : 'Salvar' }}</button>
      <button v-if="item" type="button" class="botao perigo" :disabled="ocupado" @click="excluir">
        {{ confirmando ? 'Toque de novo para excluir' : 'Excluir' }}</button>
      <small v-if="item && confirmando" class="suave aviso-excluir">Os lançamentos ligados a ele ficam sem cartão, mas não são apagados.</small>
    </template>
  </Janela>
</template>

<style scoped>
.previa { position: relative; display: grid; gap: 4px; padding: 18px; min-height: 120px; align-content: end; border-radius: 18px; color: #fff; overflow: hidden;
  background: linear-gradient(135deg, var(--c), color-mix(in srgb, var(--c) 60%, #0f172a)); }
.previa :deep(.icone-carteira) { position: absolute; top: 16px; left: 18px; }
.previa-nome { font-size: 1.15rem; font-weight: 650; letter-spacing: -.02em; }
.previa-tipo { font-size: .8rem; opacity: .8; }
.grupo { border: 0; padding: 0; margin: 0; min-width: 0; }
.grupo legend { font-weight: 560; font-size: .9rem; margin-bottom: 7px; padding: 0; }
.opcoes { display: grid; grid-template-columns: repeat(auto-fill, minmax(124px, 1fr)); gap: 6px; }
.opcoes button { display: flex; align-items: center; gap: 8px; min-height: 46px; padding: 0 10px; border-radius: 12px; border: 1px solid var(--linha);
  font-size: .82rem; font-weight: 540; color: var(--suave); text-align: left; }
.opcoes button[aria-pressed='true'] { border-color: var(--acento); color: var(--tinta); font-weight: 620; background: var(--acento-suave); box-shadow: 0 0 0 1px var(--acento) inset; }
.lado { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.cores { display: flex; flex-wrap: wrap; gap: 10px; }
.cores button { width: 34px; height: 34px; border-radius: 50%; box-shadow: 0 0 0 2px var(--cartao) inset; }
.cores button[aria-pressed='true'] { outline: 2.5px solid var(--tinta); outline-offset: 2px; }
.alternar { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; align-items: center; font-weight: 560; }
.alternar input { width: 20px; height: 20px; accent-color: var(--acento); }
.alternar small { grid-column: 2; color: var(--suave); font-weight: 400; font-size: .84rem; }
.aviso-excluir { text-align: center; font-size: .82rem; }
</style>
