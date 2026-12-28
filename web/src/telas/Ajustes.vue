<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import CampoDinheiro from '../componentes/CampoDinheiro.vue';
import Avisos from '../componentes/Avisos.vue';
import Perfil from '../componentes/Perfil.vue';
import { tema, type Tema } from '../tema';
import { api, avisar, carregar, estado } from '../estado';
import { nomeMes } from '../formato';
import type { Config, Resumo } from '../tipos';

const { r } = defineProps<{ r: Resumo }>();
const TEMAS: { id: Tema; nome: string; dica: string }[] = [
  { id: 'auto', nome: 'Automático', dica: 'Segue o celular' },
  { id: 'claro', nome: 'Claro', dica: 'Sempre claro' },
  { id: 'escuro', nome: 'Noturno', dica: 'Sempre escuro' },
];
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
    <Avisos />
    <section class="cartao aparencia" aria-labelledby="ajustes-aparencia">
      <h2 id="ajustes-aparencia">Aparência</h2>
      <div class="temas" role="radiogroup" aria-labelledby="ajustes-aparencia">
        <button v-for="t in TEMAS" :key="t.id" type="button" role="radio" :aria-checked="tema === t.id" :class="t.id" @click="tema = t.id">
          <span class="previa-tema" aria-hidden="true"><i /><i /><i /></span>
          <strong>{{ t.nome }}</strong><small>{{ t.dica }}</small>
        </button>
      </div>
    </section>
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
/* Aparência: cada opção mostra uma miniatura do app naquele tema */
.aparencia h2 { margin-bottom: 14px; }
.temas { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.temas button { display: grid; gap: 2px; padding: 8px 8px 12px; border-radius: 16px; border: 1.5px solid var(--linha); text-align: left; transition: border-color .15s, background .15s; }
.temas button:hover { border-color: color-mix(in srgb, var(--acento) 45%, var(--linha)); }
.temas button[aria-checked='true'] { border-color: var(--acento); background: var(--acento-suave); }
.temas strong { padding: 0 4px; font-size: .88rem; font-weight: 620; }
.temas small { padding: 0 4px; font-size: .74rem; color: var(--suave); }
.previa-tema { position: relative; display: block; height: 58px; margin-bottom: 8px; border-radius: 10px; overflow: hidden;
  --f: #f4f6fa; --c: #ffffff; --l: #e6e9f0; --a: #3263f5; background: var(--f); border: 1px solid var(--l); }
.escuro .previa-tema { --f: #0a0e17; --c: #121826; --l: #1f2838; --a: #6b8bff; }
.auto .previa-tema { background: linear-gradient(135deg, #f4f6fa 50%, #0a0e17 50%); }
.previa-tema i { position: absolute; border-radius: 5px; background: var(--c); border: 1px solid var(--l); }
.previa-tema i:nth-child(1) { left: 8px; top: 8px; width: 46%; height: 18px; }
.previa-tema i:nth-child(2) { left: 8px; top: 32px; width: 70%; height: 16px; }
.previa-tema i:nth-child(3) { right: 8px; top: 8px; width: 16px; height: 16px; border: 0; border-radius: 50%; background: var(--a); }
.auto .previa-tema i { background: color-mix(in srgb, #fff 50%, #121826); border-color: transparent; }
.auto .previa-tema i:nth-child(3) { background: #3263f5; }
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
  .ajustes > :deep(.perfil) { grid-row: span 4; }
}
</style>
