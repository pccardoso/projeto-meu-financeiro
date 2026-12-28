<script setup lang="ts">
import { alternarTema, escuro } from '../tema';
</script>
<template>
  <button class="botao-tema" type="button" :aria-label="escuro ? 'Usar modo claro' : 'Usar modo noturno'" :title="escuro ? 'Modo claro' : 'Modo noturno'" @click="alternarTema">
    <svg class="icone" viewBox="0 0 24 24" aria-hidden="true">
      <g :class="['sol', { some: !escuro }]"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></g>
      <path :class="['lua', { some: escuro }]" d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
    </svg>
    <span class="rotulo-tema">{{ escuro ? 'Modo claro' : 'Modo noturno' }}</span>
  </button>
</template>
<style scoped>
.botao-tema { display: flex; align-items: center; gap: 12px; color: var(--suave); }
.botao-tema:hover { color: var(--tinta); }
svg { overflow: visible; }
.sol, .lua { transform-origin: 12px 12px; transition: transform .45s cubic-bezier(.2, .8, .2, 1), opacity .3s; }
.sol.some { transform: rotate(-90deg) scale(.4); opacity: 0; }
.lua.some { transform: rotate(90deg) scale(.4); opacity: 0; }
@media (prefers-reduced-motion: reduce) { .sol, .lua { transition: none; } }
</style>
