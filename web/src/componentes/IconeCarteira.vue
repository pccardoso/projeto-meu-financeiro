<script lang="ts">
const ICONES: Record<string, string> = {
  credito: 'M3 6h18v12H3zM3 10h18M7 15h3',
  debito: 'M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18',
  emprestimo: 'M12 3v18M16.5 7.5C16 6 14.3 5 12 5c-2.8 0-4.5 1.3-4.5 3.2 0 4.3 9 2.4 9 6.8 0 1.9-1.8 3.5-4.5 3.5-2.4 0-4.1-1-4.6-2.6',
  consignado: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4',
  fiado: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6',
  dinheiro: 'M2 7h20v10H2zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM5.5 10v.01M18.5 14v.01',
  outro: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4M16 13.5h.01',
};
</script>
<script setup lang="ts">
defineProps<{ tipo: string; claro?: boolean; tamanho?: number }>();
</script>
<template>
  <span class="icone-carteira" :class="{ claro }" :style="{ '--t': `${tamanho ?? 28}px` }" aria-hidden="true">
    <svg viewBox="0 0 24 24"><path :d="ICONES[tipo] ?? ICONES.outro" /></svg>
  </span>
</template>
<style scoped>
.icone-carteira { display: grid; place-items: center; flex: none; width: var(--t); height: var(--t); border-radius: 30%; color: var(--acento); background: var(--acento-suave); }
.claro { color: #fff; background: rgb(255 255 255 / .2); width: calc(var(--t) * 1.3); height: calc(var(--t) * 1.3); }
svg { width: 58%; height: 58%; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
</style>
