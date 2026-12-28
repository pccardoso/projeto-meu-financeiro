<script lang="ts">
// Ícone e cor de cada categoria. Categoria desconhecida cai numa etiqueta neutra.
// Os nomes especiais "Salário" e "Entrada" servem para a aba de entradas.
const ICONES: Record<string, { d: string; cor: string }> = {
  Supermercado: { cor: '#f07a3a', d: 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2M9 19a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM17 19a1 1 0 1 0 0 2 1 1 0 0 0 0-2z' },
  Fastfood: { cor: '#f0a033', d: 'M4 11h16M5 11a7 7 0 0 1 14 0M4 15h16M5 15v1a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-1' },
  Transporte: { cor: '#14a8cf', d: 'M5 17h14v-5l-2-5H7l-2 5zM5 12h14M7.5 17v2M16.5 17v2M8 14.5h.01M16 14.5h.01' },
  Moradia: { cor: '#3263f5', d: 'M3.5 10.5 12 4l8.5 6.5V20h-17zM9.5 20v-6h5v6' },
  'Educação': { cor: '#5b5fd6', d: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v6' },
  'Farmácia': { cor: '#e0559b', d: 'M10.5 20.5a5 5 0 0 1-7-7l7-7a5 5 0 0 1 7 7zM7 10l7 7' },
  Casa: { cor: '#1f9bb5', d: 'M9 3h6l3 8H6zM12 11v8M8 21h8' },
  'Vestuário': { cor: '#8b6cf6', d: 'M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3a4 4 0 0 1-8 0' },
  'Eletrônicos': { cor: '#4f6bd8', d: 'M3 5h18v11H3zM8 20h8M12 16v4' },
  'Comunicação': { cor: '#14a8cf', d: 'M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0M12 19.5h.01' },
  Assinaturas: { cor: '#e0559b', d: 'M4 6h16v12H4zM10 9.5v5l4-2.5z' },
  'Escritório': { cor: '#64748b', d: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18' },
  'Empréstimo': { cor: '#5b5fd6', d: 'M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18' },
  'Presentes e Natal': { cor: '#e0559b', d: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C10.5 4 7 4 7 6s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1' },
  'Taxas do cartão': { cor: '#64748b', d: 'M3 6h18v12H3zM3 10h18M7 15h3' },
  Lazer: { cor: '#8b6cf6', d: 'M6 9h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.2 2L15 14H9l-1.8 2A3 3 0 0 1 2 14v-1a4 4 0 0 1 4-4zM7 11.5v3M5.5 13h3M15.5 12.5h.01M17.5 14h.01' },
  'Não identificado': { cor: '#64748b', d: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01' },
  'Salário': { cor: '#14a8cf', d: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4M16 13.5h.01' },
  Entrada: { cor: '#14a8cf', d: 'M12 3v12m0 0-4-4m4 4 4-4M5 21h14' },
};
const PADRAO = { cor: '#64748b', d: 'M3 12V4h8l9 9-8 8zM7.5 8h.01' };
export const iconeDe = (nome: string) => ICONES[nome] ?? PADRAO;
</script>

<script setup lang="ts">
import { computed } from 'vue';
const props = defineProps<{ nome: string; tamanho?: number }>();
const i = computed(() => iconeDe(props.nome));
</script>

<template>
  <span class="icone-cat" :style="{ '--c': i.cor, '--t': `${tamanho ?? 40}px` }" aria-hidden="true">
    <svg viewBox="0 0 24 24"><path :d="i.d" /></svg>
  </span>
</template>

<style scoped>
.icone-cat { display: grid; place-items: center; flex: none; width: var(--t); height: var(--t); border-radius: 32%;
  color: var(--c); background: color-mix(in srgb, var(--c) 13%, var(--cartao)); }
svg { width: 52%; height: 52%; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
@media (prefers-color-scheme: dark) {
  .icone-cat { color: color-mix(in srgb, var(--c) 70%, #fff); background: color-mix(in srgb, var(--c) 20%, var(--cartao)); }
}
</style>
