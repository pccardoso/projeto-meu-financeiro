<script setup lang="ts">
// Janela de edição: sobe de baixo no celular e vira gaveta lateral nas telas maiores.
import { onMounted, ref } from 'vue';
defineProps<{ titulo: string }>();
const emit = defineEmits<{ fechar: []; enviar: [] }>();
const janela = ref<HTMLDialogElement>();
onMounted(() => janela.value!.showModal());
defineExpose({ fechar: () => janela.value?.close() });
</script>

<template>
  <dialog ref="janela" aria-labelledby="janela-titulo" @close="emit('fechar')" @click.self="janela!.close()">
    <form novalidate @submit.prevent="emit('enviar')">
      <div class="topo">
        <i class="alca" aria-hidden="true" />
        <h2 id="janela-titulo">{{ titulo }}</h2>
        <button type="button" class="fechar" aria-label="Fechar" @click="janela!.close()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      </div>
      <div class="corpo"><slot /></div>
      <div class="acoes"><slot name="acoes" /></div>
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
.fechar { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 12px; background: var(--trilho); color: var(--suave); }
.fechar:hover { color: var(--tinta); }
.fechar svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
.corpo { display: grid; gap: 18px; padding: 6px 20px 4px; }
.acoes { display: grid; gap: 6px; padding: 18px 20px calc(env(safe-area-inset-bottom) + 18px); }
@media (min-width: 720px) {
  dialog { max-width: 460px; height: calc(100dvh - 24px); max-height: none; margin: 12px 12px 12px auto; border-radius: 26px; animation-name: entrar-lado; }
  .alca { display: none; }
  .topo { padding: 26px 28px 12px; }
  h2 { font-size: 1.5rem; }
  .corpo { padding: 8px 28px 4px; gap: 20px; }
  .acoes { margin-top: auto; padding: 22px 28px 26px; }
}
</style>
