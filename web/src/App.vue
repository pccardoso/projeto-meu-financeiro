<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import Avatar from './componentes/Avatar.vue';
import FormCarteira from './componentes/FormCarteira.vue';
import FormMeta from './componentes/FormMeta.vue';
import Formulario from './componentes/Formulario.vue';
import Marca from './componentes/Marca.vue';
import TrocaMes from './componentes/TrocaMes.vue';
import { carregar, estado, irPara } from './estado';
import Ajustes from './telas/Ajustes.vue';
import Calendario from './telas/Calendario.vue';
import Carteira from './telas/Carteira.vue';
import Contas from './telas/Contas.vue';
import Entrar from './telas/Entrar.vue';
import Inicio from './telas/Inicio.vue';
import Metas from './telas/Metas.vue';

const voltou = () => { if (document.visibilityState === 'visible' && estado.sessao === 'dentro' && !estado.edicao && !estado.editarCarteira && !estado.editarMeta) void carregar(); };
onMounted(() => { void carregar(); document.addEventListener('visibilitychange', voltou); });
onUnmounted(() => document.removeEventListener('visibilitychange', voltou));

function lancar() {
  if (estado.tela === 'carteira') return void (estado.editarCarteira = {});
  if (estado.tela === 'metas') return void (estado.editarMeta = {});
  const tipo = estado.tela === 'contas' ? ({ gastos: 'gasto', fixas: 'fixa', parceladas: 'parcelada', entradas: 'extra' } as const)[estado.aba] : 'gasto';
  estado.edicao = { tipo };
}
const TELAS = [
  { id: 'inicio', nome: 'Resumo', icone: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z' },
  { id: 'contas', nome: 'Extrato', icone: 'M5 6h14M5 12h14M5 18h9' },
  { id: 'calendario', nome: 'Calendário', icone: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01' },
  { id: 'carteira', nome: 'Carteira', icone: 'M3 6h18v12H3zM3 10h18M7 15h3' },
  { id: 'metas', nome: 'Metas', icone: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01' },
] as const;
</script>

<template>
  <Entrar v-if="estado.sessao === 'fora'" />
  <template v-else-if="estado.resumo">
    <nav class="navegacao" aria-label="Principal">
      <div class="marca"><Marca /><span>Meu controle</span></div>
      <button class="lancar" aria-label="Lançar" title="Lançar" @click="lancar">
        <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg><span class="rotulo">Lançar</span>
      </button>
      <div class="itens">
        <button v-for="t in TELAS" :key="t.id" :aria-current="estado.tela === t.id ? 'page' : undefined" @click="irPara(t.id)">
          <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path :d="t.icone" /></svg><span>{{ t.nome }}</span>
        </button>
      </div>
      <button class="eu" :aria-current="estado.tela === 'ajustes' ? 'page' : undefined" aria-label="Perfil e ajustes" @click="irPara('ajustes')">
        <Avatar :nome="estado.usuario?.nome" :foto="estado.usuario?.foto" :tamanho="38" />
        <span class="eu-texto"><strong>{{ estado.usuario?.nome ?? 'Você' }}</strong><small>Perfil e ajustes</small></span>
      </button>
    </nav>
    <main class="tela" :aria-busy="estado.carregando">
      <TrocaMes v-if="estado.tela !== 'ajustes'" />
      <p v-if="estado.erro" class="erro" role="alert">{{ estado.erro }}</p>
      <Transition name="troca" mode="out-in">
        <Inicio v-if="estado.tela === 'inicio'" :key="'inicio'" :r="estado.resumo" />
        <Contas v-else-if="estado.tela === 'contas'" :key="'contas'" :r="estado.resumo" />
        <Calendario v-else-if="estado.tela === 'calendario'" :key="'calendario'" :r="estado.resumo" />
        <Carteira v-else-if="estado.tela === 'carteira'" :key="'carteira'" :r="estado.resumo" />
        <Metas v-else-if="estado.tela === 'metas'" :key="'metas'" :r="estado.resumo" />
        <Ajustes v-else :key="'ajustes'" :r="estado.resumo" />
      </Transition>
    </main>
    <Formulario v-if="estado.edicao" :edicao="estado.edicao" :mes="estado.resumo.mes" @fechar="estado.edicao = null" />
    <FormCarteira v-if="estado.editarCarteira" :item="estado.editarCarteira.item" @fechar="estado.editarCarteira = null" />
    <FormMeta v-if="estado.editarMeta" :item="estado.editarMeta.item" @fechar="estado.editarMeta = null" />
  </template>
  <main v-else class="espera">
    <Marca class="espera-marca" />
    <template v-if="estado.erro"><p class="erro" role="alert">{{ estado.erro }}</p><button class="botao" @click="carregar()">Tentar de novo</button></template>
    <p v-else class="suave">Carregando suas contas…</p>
  </main>
  <p class="aviso" role="status" :class="{ visivel: estado.aviso }">
    <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>{{ estado.aviso }}
  </p>
</template>

<style scoped>
/* ---------- Celular: barra flutuante no rodapé + botão de lançar ---------- */
.navegacao { position: fixed; z-index: 3; inset: auto 0 0; display: flex; align-items: center; gap: 10px;
  padding: 0 14px calc(env(safe-area-inset-bottom) + 12px); pointer-events: none; }
.navegacao > * { pointer-events: auto; }
.marca { display: none; }
.itens { flex: 1; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); padding: 5px; border-radius: 24px;
  background: color-mix(in srgb, var(--cartao) 88%, transparent); border: 1px solid var(--linha); box-shadow: var(--sombra-alta);
  backdrop-filter: blur(16px) saturate(1.6); -webkit-backdrop-filter: blur(16px) saturate(1.6); }
.itens button { display: grid; justify-items: center; align-content: center; gap: 3px; min-height: 52px; border-radius: 18px;
  font-size: .64rem; font-weight: 550; color: var(--suave); transition: background .15s, color .15s; }
.eu { display: none; }
.itens button[aria-current] { color: var(--acento); background: var(--acento-suave); font-weight: 650; }
.itens .icone { width: 22px; height: 22px; }
.lancar { order: 2; flex: none; display: grid; place-items: center; width: 64px; height: 64px; border-radius: 22px;
  background: var(--acento); color: var(--sobre-acento); box-shadow: 0 10px 24px -8px color-mix(in srgb, var(--acento) 70%, transparent);
  transition: transform .12s, background .15s; }
.lancar:hover { background: var(--acento-forte); }
.lancar:active { transform: scale(.95); }
.lancar .icone { width: 26px; height: 26px; stroke-width: 2.2; }
.rotulo { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

/* ---------- Tablet: trilho lateral com ícones ---------- */
@media (min-width: 720px) {
  .navegacao { inset: 0 auto 0 0; width: var(--lateral); flex-direction: column; align-items: stretch; gap: 20px;
    padding: 22px 12px; background: var(--cartao); border-right: 1px solid var(--linha); }
  .marca { display: grid; place-items: center; }
  .marca span { display: none; }
  .lancar { order: 0; width: 100%; height: 52px; border-radius: 16px; }
  .itens { flex: none; grid-template-columns: 1fr !important; gap: 4px; padding: 0; border: 0; border-radius: 0; background: none; box-shadow: none; backdrop-filter: none; -webkit-backdrop-filter: none; }
  .itens button { min-height: 60px; border-radius: 16px; font-size: .7rem; }
  .eu { display: grid; place-items: center; margin-top: auto; padding: 8px 0; border-radius: 16px; }
  .eu:hover, .eu[aria-current] { background: var(--trilho); }
  .eu[aria-current] :deep(.avatar) { box-shadow: 0 0 0 2px var(--cartao), 0 0 0 4px var(--acento); }
  .eu-texto { display: none; }
  .itens button:hover:not([aria-current]) { color: var(--tinta); background: var(--trilho); }
}

/* ---------- Desktop: barra lateral completa ---------- */
@media (min-width: 1120px) {
  .navegacao { padding: 26px 18px; gap: 24px; }
  .marca { display: flex; align-items: center; gap: 11px; padding: 0 6px; }
  .marca span { display: block; font-weight: 680; font-size: 1.08rem; letter-spacing: -.02em; }
  .lancar { display: flex; justify-content: center; gap: 8px; height: 48px; border-radius: 14px; font-weight: 600; box-shadow: none; }
  .lancar .rotulo { position: static; width: auto; height: auto; overflow: visible; clip-path: none; }
  .lancar .icone { width: 20px; height: 20px; }
  .eu { display: flex; align-items: center; gap: 11px; padding: 10px; text-align: left; border-top: 0; }
  .eu-texto { display: grid; min-width: 0; }
  .eu-texto strong { font-weight: 620; font-size: .92rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .eu-texto small { color: var(--suave); font-size: .8rem; }
  .itens button { display: flex; align-items: center; justify-content: flex-start; gap: 12px; min-height: 44px; padding: 0 14px; font-size: .95rem; border-radius: 12px; }
  .itens .icone { width: 20px; height: 20px; }
}

.troca-enter-active { transition: opacity .2s ease, transform .2s ease; }
.troca-leave-active { transition: opacity .1s ease; }
.troca-enter-from { opacity: 0; transform: translateY(6px); }
.troca-leave-to { opacity: 0; }

.espera { display: grid; gap: 16px; place-content: center; justify-items: center; min-height: 100dvh; padding: 24px; text-align: center; }
.espera-marca { width: 48px; height: 48px; animation: pulsar 1.4s ease-in-out infinite; }
@keyframes pulsar { 50% { opacity: .45; } }

.aviso { position: fixed; z-index: 10; left: 50%; bottom: calc(env(safe-area-inset-bottom) + 100px); display: flex; align-items: center; gap: 8px;
  transform: translate(-50%, 12px); padding: 11px 18px 11px 14px; border-radius: 14px; background: var(--tinta); color: var(--fundo); font-weight: 560;
  box-shadow: var(--sombra-alta); opacity: 0; pointer-events: none; transition: .2s ease; white-space: nowrap; }
.aviso .icone { color: var(--acento); }
.aviso.visivel { opacity: 1; transform: translate(-50%, 0); }
@media (min-width: 720px) {
  .aviso { left: auto; right: 28px; bottom: 28px; transform: translateY(12px); }
  .aviso.visivel { transform: none; }
}
</style>
