<script setup lang="ts">
import { computed } from 'vue';
const { nome = '', foto = null, tamanho = 40 } = defineProps<{ nome?: string; foto?: string | null; tamanho?: number }>();
const iniciais = computed(() => {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
});
</script>
<template>
  <span class="avatar" :style="{ '--t': `${tamanho}px` }" aria-hidden="true">
    <img v-if="foto" :src="foto" alt="" />
    <template v-else>{{ iniciais }}</template>
  </span>
</template>
<style scoped>
.avatar { display: grid; place-items: center; flex: none; width: var(--t); height: var(--t); border-radius: 50%; overflow: hidden;
  font-size: calc(var(--t) * .38); font-weight: 640; letter-spacing: -.02em; color: #fff;
  background: linear-gradient(135deg, var(--acento), var(--parceladas)); }
img { width: 100%; height: 100%; object-fit: cover; }
</style>
