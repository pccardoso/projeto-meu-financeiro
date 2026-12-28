<script setup lang="ts">
// Digita como no caixa eletrônico: 1 2 5 0 vira 12,50. O modelo é em centavos.
const valor = defineModel<number>({ required: true });
defineProps<{ grande?: boolean }>();
const mostrar = (c: number) => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
function digitar(e: Event) {
  const campo = e.target as HTMLInputElement;
  const { inputType, data } = e as InputEvent;
  if (inputType === 'insertText' && /^\d$/.test(data ?? '')) { if (valor.value < 10_000_000) valor.value = valor.value * 10 + Number(data); }
  else if (inputType === 'deleteContentBackward' && campo.value) valor.value = Math.floor(valor.value / 10);
  else valor.value = Number(campo.value.replace(/\D/g, '').slice(0, 8)); // colar, apagar tudo, teclado com composição
  campo.value = mostrar(valor.value);
  irParaFim(e);
}
// O cursor fica sempre no fim, onde quer que a pessoa toque. Sem isso, os dígitos entrariam no lugar errado.
function irParaFim(e: Event) {
  const campo = e.target as HTMLInputElement;
  campo.setSelectionRange(campo.value.length, campo.value.length);
  requestAnimationFrame(() => campo.setSelectionRange(campo.value.length, campo.value.length));
}
</script>
<template>
  <div class="caixa" :class="{ grande }"><b aria-hidden="true">R$</b><input class="num" inputmode="numeric" autocomplete="off" :value="mostrar(valor)" @input="digitar" @focus="irParaFim" @click="irParaFim" /></div>
</template>
<style scoped>
.caixa { position: relative; }
b { position: absolute; left: 16px; top: 0; bottom: 0; display: grid; place-items: center; color: var(--suave); font-weight: 560; }
.caixa input { width: 100%; min-height: 50px; padding: 0 16px 0 50px; border: 1px solid var(--linha); border-radius: 14px; background: var(--cartao);
  text-align: right; font-weight: 600; box-shadow: 0 1px 2px rgb(15 23 42 / .04); transition: border-color .15s, box-shadow .15s; }
.caixa input:hover { border-color: color-mix(in srgb, var(--suave) 45%, var(--linha)); }
.caixa input:focus { outline: none; border-color: var(--acento); box-shadow: 0 0 0 4px var(--acento-suave); }
.grande input { min-height: 76px; font-size: 2.2rem; font-weight: 640; letter-spacing: -.04em; border-radius: 18px; background: var(--fundo); }
.grande b { font-size: 1.05rem; }
</style>
