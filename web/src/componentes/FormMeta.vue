<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { api, avisar, carregar, estado } from '../estado';
import { CORES, dinheiro, mesAno, somarMes } from '../formato';
import type { Meta } from '../tipos';
import CampoDinheiro from './CampoDinheiro.vue';
import Janela from './Janela.vue';

const { item } = defineProps<{ item?: Meta }>();
const emit = defineEmits<{ fechar: [] }>();
const atual = estado.mesAtual || estado.resumo!.mes;
const f = reactive({ nome: item?.nome ?? '', alvo: item?.alvo ?? 0, guardado: item?.guardado ?? 0, prazo: item?.prazo ?? '', cor: item?.cor ?? CORES[0], somar: 0 });
const janela = ref<InstanceType<typeof Janela>>();
const erro = ref(''), ocupado = ref(false), confirmando = ref(false);
const meses = computed(() => {
  if (!f.prazo) return null;
  const i = (m: string) => +m.slice(0, 4) * 12 + +m.slice(5, 7);
  return Math.max(1, i(f.prazo) - i(atual) + 1);
});
const porMes = computed(() => (meses.value ? Math.ceil(Math.max(0, f.alvo - f.guardado - f.somar) / meses.value) : null));
const SUGESTOES = ['Reserva de emergência', 'Viagem', 'Quitar empréstimo', 'Carro', 'Celular novo'];

async function executar(acao: () => Promise<unknown>, aviso: string) {
  if (ocupado.value) return;
  ocupado.value = true; erro.value = '';
  try { await acao(); janela.value?.fechar(); avisar(aviso); await carregar(); }
  catch (e) { erro.value = (e as Error).message; }
  finally { ocupado.value = false; }
}
function salvar() {
  if (!f.alvo) { erro.value = 'Digite quanto quer juntar.'; return; }
  const corpo = { nome: f.nome, alvo: f.alvo, guardado: f.guardado + f.somar, prazo: f.prazo || null, cor: f.cor };
  void executar(() => (item ? api(`metas/${item.id}`, 'PUT', corpo) : api('metas', 'POST', corpo)), f.somar ? `${dinheiro(f.somar)} guardados` : 'Salvo');
}
function excluir() {
  if (!confirmando.value) { confirmando.value = true; return; }
  void executar(() => api(`metas/${item!.id}`, 'DELETE'), 'Meta excluída');
}
</script>

<template>
  <Janela ref="janela" :titulo="item ? 'Editar meta' : 'Nova meta'" @fechar="emit('fechar')" @enviar="salvar">
    <label class="campo"><span>Nome</span><input v-model="f.nome" maxlength="60" autocomplete="off" placeholder="Ex.: Viagem de férias" /></label>
    <div v-if="!item && !f.nome" class="sugestoes">
      <button v-for="s in SUGESTOES" :key="s" type="button" @click="f.nome = s">{{ s }}</button>
    </div>
    <label class="campo"><span>Quanto quer juntar</span><CampoDinheiro v-model="f.alvo" grande /></label>
    <label class="campo"><span>Já tem guardado</span><CampoDinheiro v-model="f.guardado" /></label>
    <label v-if="item" class="campo"><span>Guardar agora (somar)</span><CampoDinheiro v-model="f.somar" />
      <small>Soma ao que já está guardado nesta meta.</small></label>
    <label class="campo"><span>Até quando (opcional)</span><input v-model="f.prazo" type="month" :min="atual" />
      <small v-if="porMes !== null && f.prazo">Guardando {{ dinheiro(porMes) }} por mês, você chega lá em {{ mesAno(f.prazo) }}.</small>
      <small v-else>Sem prazo, a meta só mostra o progresso. Sugestão: {{ mesAno(somarMes(atual, 6)) }}.</small></label>
    <fieldset class="campo grupo">
      <legend>Cor</legend>
      <div class="cores">
        <button v-for="c in CORES" :key="c" type="button" :style="{ background: c }" :aria-pressed="f.cor === c" :aria-label="`Cor ${c}`" @click="f.cor = c" />
      </div>
    </fieldset>
    <template #acoes>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
      <button class="botao" :disabled="ocupado">{{ ocupado ? 'Salvando…' : 'Salvar' }}</button>
      <button v-if="item" type="button" class="botao perigo" :disabled="ocupado" @click="excluir">{{ confirmando ? 'Toque de novo para excluir' : 'Excluir meta' }}</button>
    </template>
  </Janela>
</template>

<style scoped>
.sugestoes { display: flex; flex-wrap: wrap; gap: 6px; margin-top: -8px; }
.sugestoes button { min-height: 34px; padding: 0 12px; border-radius: 99px; font-size: .82rem; font-weight: 550; color: var(--acento); background: var(--acento-suave); }
.grupo { border: 0; padding: 0; margin: 0; min-width: 0; }
.grupo legend { font-weight: 560; font-size: .9rem; margin-bottom: 7px; padding: 0; }
.cores { display: flex; flex-wrap: wrap; gap: 10px; }
.cores button { width: 34px; height: 34px; border-radius: 50%; box-shadow: 0 0 0 2px var(--cartao) inset; }
.cores button[aria-pressed='true'] { outline: 2.5px solid var(--tinta); outline-offset: 2px; }
</style>
