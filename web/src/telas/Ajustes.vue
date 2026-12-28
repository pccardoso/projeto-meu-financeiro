<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import CampoDinheiro from '../componentes/CampoDinheiro.vue';
import Perfil from '../componentes/Perfil.vue';
import { api, avisar, carregar, estado } from '../estado';
import { nomeMes } from '../formato';
import type { Config, Resumo } from '../tipos';

const { r } = defineProps<{ r: Resumo }>();
const f = reactive({ salario: r.salario, guardado: 0, estimativaDiaADia: 0 });
const original = ref({ guardado: 0, guardadoMes: r.mes });
const pronto = ref(false), erro = ref(''), ocupado = ref(false);
const mesGuardado = ref(r.mes);
async function buscar() {
  erro.value = '';
  try {
    const c = await api<Config>('config');
    Object.assign(f, { guardado: c.guardado, estimativaDiaADia: c.estimativaDiaADia });
    original.value = c; mesGuardado.value = c.guardadoMes; pronto.value = true;
  } catch (e) { erro.value = (e as Error).message; }
}
onMounted(buscar);
async function salvar() {
  ocupado.value = true; erro.value = '';
  // Mudou o guardado: o novo valor passa a valer no começo do mês aberto.
  const guardadoMes = f.guardado === original.value.guardado ? original.value.guardadoMes : r.mes;
  try {
    await api('config', 'PUT', { ...f, salarioAPartirDe: r.mes, guardadoMes });
    original.value = { guardado: f.guardado, guardadoMes }; mesGuardado.value = guardadoMes;
    avisar('Salvo'); await carregar();
  } catch (e) { erro.value = (e as Error).message; } finally { ocupado.value = false; }
}
async function baixar() {
  try {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await api('backup'), null, 1)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'dados.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch (e) { erro.value = (e as Error).message; }
}
async function sair() {
  try { await api('auth/sair', 'POST'); Object.assign(estado, { sessao: 'fora', resumo: null, usuario: null, tela: 'inicio' }); }
  catch (e) { erro.value = (e as Error).message; }
}
</script>
<template>
  <div class="ajustes">
    <h1>Perfil e ajustes</h1>
    <Perfil />
    <section class="cartao principal" aria-labelledby="ajustes-dinheiro">
      <h2 id="ajustes-dinheiro">Seu dinheiro</h2>
      <form v-if="pronto" @submit.prevent="salvar">
        <label class="campo"><span>Salário líquido</span><CampoDinheiro v-model="f.salario" /><small>Se mudar, vale de {{ nomeMes(r.mes) }} em diante. Os meses anteriores ficam como estão.</small></label>
        <label class="campo"><span>Dinheiro guardado</span><CampoDinheiro v-model="f.guardado" /><small>{{ f.guardado === original.guardado ? `Valor no começo de ${nomeMes(mesGuardado)}.` : `Vai valer como o guardado no começo de ${nomeMes(r.mes)}.` }}</small></label>
        <label class="campo"><span>Dia a dia estimado por mês</span><CampoDinheiro v-model="f.estimativaDiaADia" /><small>Só entra na previsão do guardado, enquanto os gastos lançados não passam dele.</small></label>
        <button class="botao" :disabled="ocupado">Salvar alterações</button>
      </form>
      <p v-else-if="!erro" class="suave">Carregando…</p>
      <button v-else class="botao simples" @click="buscar">Tentar de novo</button>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
    </section>
    <section class="cartao lado" aria-labelledby="ajustes-conta">
      <h2 id="ajustes-conta">Seus dados</h2>
      <p class="suave">A cópia traz tudo que você lançou, num arquivo <code>dados.json</code>. Guarde em um lugar seguro.</p>
      <button class="botao simples" @click="baixar">
        <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14" /></svg>Baixar cópia dos dados</button>
      <button class="botao perigo" @click="sair">Sair</button>
    </section>
  </div>
</template>
<style scoped>
.ajustes { display: grid; gap: 14px; padding-top: 8px; }
h1 { font-size: 1.6rem; font-weight: 680; letter-spacing: -.03em; margin-bottom: 4px; }
h2 { margin-bottom: 18px; }
form { display: grid; gap: 22px; }
.erro { margin-top: 14px; }
.lado { display: grid; gap: 10px; align-content: start; }
.lado h2 { margin-bottom: 2px; } .lado .suave { margin-bottom: 8px; font-size: .9rem; }
code { font-size: .86em; padding: 1px 6px; border-radius: 6px; background: var(--trilho); }
@media (min-width: 720px) {
  .ajustes { gap: 18px; padding-top: 0; }
  h1 { font-size: 2rem; margin-bottom: 8px; }
  .cartao { padding: 28px; }
}
@media (min-width: 1120px) {
  .ajustes { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); align-items: start; gap: 20px; }
  h1 { grid-column: 1 / -1; font-size: 2.25rem; }
  .principal form { max-width: 520px; }
  .ajustes > :deep(.perfil) { grid-row: span 2; }
}
</style>
