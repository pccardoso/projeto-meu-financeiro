<script setup lang="ts">
import { computed } from 'vue';
import { carregar, estado, irPara } from '../estado';
import Avatar from './Avatar.vue';
import { nomeMes, somarMes } from '../formato';
const r = computed(() => estado.resumo!);
// O mês que a API abre por padrão é o "atual" do app.
const atual = computed(() => estado.mesAtual);
const contexto = computed(() => ({ contas: 'Extrato de', calendario: 'Calendário de', comparar: 'Comparativo de', carteira: 'Carteira em', metas: 'Metas e limites em' } as Record<string, string>)[estado.tela] ?? 'Resumo de');
</script>
<template>
  <header>
    <div class="titulo">
      <p class="contexto">{{ contexto }}</p>
      <h1 aria-live="polite"><span class="mes">{{ nomeMes(r.mes) }}</span> <span class="ano">{{ r.mes.slice(0, 4) }}</span></h1>
    </div>
    <div class="controles">
      <button v-if="atual && r.mes !== atual" class="hoje" aria-label="Voltar ao mês atual" :disabled="estado.carregando" @click="carregar(atual)">
        <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4M12 8v4l3 2" /></svg><span>Mês atual</span></button>
      <div class="setas">
        <button aria-label="Mês anterior" :disabled="r.mes <= r.mesInicial || estado.carregando" @click="carregar(somarMes(r.mes, -1))">
          <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
        <button aria-label="Próximo mês" :disabled="estado.carregando" @click="carregar(somarMes(r.mes, 1))">
          <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
      </div>
      <button class="engrenagem" aria-label="Perfil e ajustes" @click="irPara('ajustes')">
        <Avatar :nome="estado.usuario?.nome" :foto="estado.usuario?.foto" :tamanho="40" /></button>
    </div>
  </header>
</template>
<style scoped>
header { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 12px;
  margin: calc(-1 * (env(safe-area-inset-top) + 8px)) -16px 12px; padding: calc(env(safe-area-inset-top) + 12px) 16px 12px;
  background: color-mix(in srgb, var(--fundo) 85%, transparent); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
.contexto { font-size: .82rem; color: var(--suave); font-weight: 500; }
h1 { font-size: 1.3rem; font-weight: 680; letter-spacing: -.03em; white-space: nowrap; }
.titulo { min-width: 0; }
.hoje span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.hoje .icone { width: 20px; height: 20px; }
.mes { display: inline-block; } .mes::first-letter { text-transform: uppercase; }
.ano { color: var(--suave); font-weight: 500; }
.controles { display: flex; align-items: center; gap: 8px; }
.setas { display: flex; padding: 3px; border-radius: 14px; background: var(--cartao); border: 1px solid var(--linha); box-shadow: var(--sombra); }
.setas button { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 11px; color: var(--tinta); transition: background .15s; }
.setas button:hover:not(:disabled) { background: var(--trilho); }
.setas button:disabled { opacity: .3; cursor: default; }
.engrenagem { display: grid; place-items: center; width: 46px; height: 46px; border-radius: 50%; background: var(--cartao); border: 1px solid var(--linha); box-shadow: var(--sombra); }
.hoje { display: grid; place-items: center; width: 40px; min-height: 40px; padding: 0; border-radius: 12px; font-size: .85rem; font-weight: 600; color: var(--acento); background: var(--acento-suave); }
@media (min-width: 720px) {
  .engrenagem { display: none; }
  .hoje { display: flex; gap: 6px; width: auto; padding: 0 12px; }
  .hoje span { position: static; width: auto; height: auto; overflow: visible; clip-path: none; }
  .hoje .icone { width: 16px; height: 16px; }
  header { position: static; margin: 0 0 24px; padding: 0; background: none; backdrop-filter: none; -webkit-backdrop-filter: none; }
  .contexto { font-size: .9rem; }
  h1 { font-size: 2rem; }
}
@media (min-width: 1120px) { h1 { font-size: 2.25rem; } }
</style>
