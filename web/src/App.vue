<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import Avatar from './componentes/Avatar.vue';
import FormCarteira from './componentes/FormCarteira.vue';
import FormMeta from './componentes/FormMeta.vue';
import Formulario from './componentes/Formulario.vue';
import Marca from './componentes/Marca.vue';
import TrocaMes from './componentes/TrocaMes.vue';
import { carregar, estado, irPara } from './estado';
import Ajustes from './telas/Ajustes.vue';
import BotaoTema from './componentes/BotaoTema.vue';
import Calendario from './telas/Calendario.vue';
import Comparar from './telas/Comparar.vue';
import Carteira from './telas/Carteira.vue';
import Contas from './telas/Contas.vue';
import Entrar from './telas/Entrar.vue';
import Inicio from './telas/Inicio.vue';
import Metas from './telas/Metas.vue';

/* ---------- Bandeja do celular: o que não cabe na barra de baixo ---------- */
const bandeja = ref(false);
const painel = ref<HTMLElement>();
const NA_BANDEJA = ['comparar', 'carteira', 'metas', 'ajustes'];
const DESCRICAO: Record<string, string> = { comparar: 'Mês a mês e no geral', carteira: 'Cartões e contas', metas: 'Metas e limites' };
const naBandeja = computed(() => NA_BANDEJA.includes(estado.tela));
async function abrirBandeja() {
  bandeja.value = !bandeja.value;
  if (bandeja.value) { await nextTick(); painel.value?.querySelector<HTMLElement>('button')?.focus(); }
}
function irPelaBandeja(tela: Parameters<typeof irPara>[0]) { bandeja.value = false; irPara(tela); }
watch(() => estado.tela, () => (bandeja.value = false));
const teclas = (e: KeyboardEvent) => { if (e.key === 'Escape' && bandeja.value) bandeja.value = false; };
onMounted(() => document.addEventListener('keydown', teclas));
onUnmounted(() => document.removeEventListener('keydown', teclas));

const voltou = () => { if (document.visibilityState === 'visible' && estado.sessao === 'dentro' && !estado.edicao && !estado.editarCarteira && !estado.editarMeta) void carregar(); };
// Aviso tocado: o app abre (ou volta) na tela que o aviso indica.
const TELAS_VALIDAS = ['inicio', 'contas', 'calendario', 'comparar', 'carteira', 'metas', 'ajustes'];
function abrirTela(tela: string | null) { if (tela && TELAS_VALIDAS.includes(tela)) irPara(tela as Parameters<typeof irPara>[0]); }
const doAviso = (e: MessageEvent) => { if (e.data?.tipo === 'abrir') { abrirTela(e.data.tela); void carregar(); } };
onMounted(() => {
  const params = new URLSearchParams(location.search);
  if (params.has('tela')) { abrirTela(params.get('tela')); history.replaceState(null, '', '/'); }
  navigator.serviceWorker?.addEventListener('message', doAviso);
  void carregar(); document.addEventListener('visibilitychange', voltou);
});
onUnmounted(() => navigator.serviceWorker?.removeEventListener('message', doAviso));
onUnmounted(() => document.removeEventListener('visibilitychange', voltou));

function lancar() {
  bandeja.value = false;
  if (estado.tela === 'carteira') return void (estado.editarCarteira = {});
  if (estado.tela === 'metas') return void (estado.editarMeta = {});
  const tipo = estado.tela === 'contas' ? ({ gastos: 'gasto', fixas: 'fixa', parceladas: 'parcelada', entradas: 'extra' } as const)[estado.aba] : 'gasto';
  estado.edicao = { tipo };
}
const TELAS = [
  { id: 'inicio', nome: 'Resumo', icone: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z' },
  { id: 'contas', nome: 'Extrato', icone: 'M5 6h14M5 12h14M5 18h9' },
  { id: 'calendario', nome: 'Calendário', icone: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01' },
  { id: 'comparar', nome: 'Comparar', icone: 'M5 20V11M12 20V5M19 20v-6M3 20h18' },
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
        <button v-for="t in TELAS" :key="t.id" :class="{ 'so-grande': NA_BANDEJA.includes(t.id) }" :aria-current="estado.tela === t.id ? 'page' : undefined" @click="irPara(t.id)">
          <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path :d="t.icone" /></svg><span>{{ t.nome }}</span>
        </button>
        <button class="mais" :class="{ aberta: bandeja }" :aria-expanded="bandeja" aria-controls="bandeja" :aria-current="naBandeja && !bandeja ? 'page' : undefined" @click="abrirBandeja">
          <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path class="mais-a" d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z" /><path class="mais-b" d="M6 6l12 12M18 6 6 18" /></svg>
          <span>{{ bandeja ? 'Fechar' : 'Mais' }}</span>
        </button>
      </div>
      <BotaoTema class="tema" />
      <button class="eu" :aria-current="estado.tela === 'ajustes' ? 'page' : undefined" aria-label="Perfil e ajustes" @click="irPara('ajustes')">
        <Avatar :nome="estado.usuario?.nome" :foto="estado.usuario?.foto" :tamanho="38" />
        <span class="eu-texto"><strong>{{ estado.usuario?.nome ?? 'Você' }}</strong><small>Perfil e ajustes</small></span>
      </button>
    </nav>
    <Transition name="veu"><div v-if="bandeja" class="veu" aria-hidden="true" @click="bandeja = false" /></Transition>
    <Transition name="bandeja">
      <div v-if="bandeja" id="bandeja" ref="painel" class="bandeja" role="dialog" aria-label="Mais opções">
        <div class="bandeja-grade">
          <button v-for="t in TELAS.filter((x) => NA_BANDEJA.includes(x.id))" :key="t.id" class="bandeja-item" :class="t.id" :aria-current="estado.tela === t.id ? 'page' : undefined" @click="irPelaBandeja(t.id)">
            <span class="bandeja-icone"><svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path :d="t.icone" /></svg></span>
            <strong>{{ t.nome }}</strong><small>{{ DESCRICAO[t.id] }}</small>
          </button>
        </div>
        <div class="bandeja-rodape">
          <button class="bandeja-eu" :aria-current="estado.tela === 'ajustes' ? 'page' : undefined" @click="irPelaBandeja('ajustes')">
            <Avatar :nome="estado.usuario?.nome" :foto="estado.usuario?.foto" :tamanho="36" />
            <span><strong>{{ estado.usuario?.nome ?? 'Você' }}</strong><small>Perfil e ajustes</small></span>
          </button>
          <BotaoTema class="bandeja-tema" />
        </div>
      </div>
    </Transition>
    <main class="tela" :aria-busy="estado.carregando">
      <TrocaMes v-if="estado.tela !== 'ajustes'" />
      <p v-if="estado.erro" class="erro" role="alert">{{ estado.erro }}</p>
      <Transition name="troca" mode="out-in">
        <Inicio v-if="estado.tela === 'inicio'" :key="'inicio'" :r="estado.resumo" />
        <Contas v-else-if="estado.tela === 'contas'" :key="'contas'" :r="estado.resumo" />
        <Calendario v-else-if="estado.tela === 'calendario'" :key="'calendario'" :r="estado.resumo" />
        <Comparar v-else-if="estado.tela === 'comparar'" :key="'comparar'" :r="estado.resumo" />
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
.navegacao { position: fixed; z-index: 5; inset: auto 0 0; display: flex; align-items: center; gap: 10px;
  padding: 0 14px calc(env(safe-area-inset-bottom) + 12px); pointer-events: none; }
.navegacao > * { pointer-events: auto; }
.marca { display: none; }
.itens { flex: 1; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 5px; border-radius: 24px;
  background: color-mix(in srgb, var(--cartao) 88%, transparent); border: 1px solid var(--linha); box-shadow: var(--sombra-alta);
  backdrop-filter: blur(16px) saturate(1.6); -webkit-backdrop-filter: blur(16px) saturate(1.6); }
.itens button { display: grid; justify-items: center; align-content: center; gap: 3px; min-height: 52px; border-radius: 18px;
  font-size: .7rem; font-weight: 550; color: var(--suave); transition: background .15s, color .15s; }
.eu, .tema { display: none; }
/* No celular a barra tem 3 telas + "Mais"; o resto fica na bandeja. */
.itens .so-grande { display: none; }
.mais .icone path { transition: opacity .2s, transform .3s cubic-bezier(.2, .8, .2, 1); transform-origin: 12px 12px; }
.mais .mais-b { opacity: 0; transform: rotate(-45deg) scale(.6); }
.mais.aberta { color: var(--tinta); background: var(--trilho); }
.mais.aberta .mais-a { opacity: 0; transform: rotate(45deg) scale(.6); }
.mais.aberta .mais-b { opacity: 1; transform: none; }

.veu { position: fixed; inset: 0; z-index: 4; background: rgb(15 23 42 / .28); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); }
.bandeja { position: fixed; z-index: 4; left: 14px; right: 14px; bottom: calc(env(safe-area-inset-bottom) + 12px + 64px + 12px);
  display: grid; gap: 10px; padding: 10px; border-radius: 26px; background: var(--cartao); border: 1px solid var(--linha); box-shadow: var(--sombra-alta);
  transform-origin: 62% 100%; }
.bandeja-grade { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.bandeja-item { display: grid; justify-items: start; align-content: start; gap: 2px; padding: 12px; border-radius: 18px; text-align: left; background: var(--fundo); transition: background .15s, transform .12s; --c: var(--acento); }
.bandeja-item:active { transform: scale(.97); }
.bandeja-item.carteira { --c: var(--parceladas); } .bandeja-item.metas { --c: var(--entradas); }
.bandeja-icone { display: grid; place-items: center; width: 38px; height: 38px; margin-bottom: 8px; border-radius: 12px; color: var(--c); background: color-mix(in srgb, var(--c) 14%, var(--cartao)); }
.bandeja-icone .icone { width: 20px; height: 20px; }
.bandeja-item strong { font-size: .9rem; font-weight: 640; }
.bandeja-item small { font-size: .72rem; color: var(--suave); line-height: 1.3; }
.bandeja-item[aria-current] { background: var(--acento-suave); box-shadow: 0 0 0 1.5px var(--acento) inset; }
.bandeja-rodape { display: flex; align-items: center; gap: 8px; padding: 4px 4px 2px; }
.bandeja-eu { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 6px; border-radius: 16px; text-align: left; }
.bandeja-eu[aria-current] { background: var(--acento-suave); }
.bandeja-eu span { display: grid; min-width: 0; }
.bandeja-eu strong { font-size: .9rem; font-weight: 620; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bandeja-eu small { font-size: .76rem; color: var(--suave); }
.bandeja-tema { flex: none; gap: 8px; min-height: 44px; padding: 0 14px; border-radius: 14px; background: var(--fundo); font-size: .84rem; font-weight: 560; color: var(--tinta); }
.bandeja-tema :deep(.icone) { width: 18px; height: 18px; }

.bandeja-enter-active { transition: transform .32s cubic-bezier(.2, .9, .25, 1.15), opacity .2s ease; }
.bandeja-leave-active { transition: transform .18s ease, opacity .15s ease; }
.bandeja-enter-from, .bandeja-leave-to { opacity: 0; transform: translateY(14px) scale(.94); }
.bandeja-enter-active .bandeja-item { animation: item-sobe .38s cubic-bezier(.2, .8, .2, 1) backwards; }
.bandeja-enter-active .bandeja-item:nth-child(2) { animation-delay: .04s; }
.bandeja-enter-active .bandeja-item:nth-child(3) { animation-delay: .08s; }
@keyframes item-sobe { from { opacity: 0; transform: translateY(8px); } }
.veu-enter-active, .veu-leave-active { transition: opacity .2s ease; }
.veu-enter-from, .veu-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .bandeja-enter-active, .bandeja-leave-active { transition: opacity .15s; } .bandeja-enter-from, .bandeja-leave-to { transform: none; } }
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
  .itens .so-grande { display: grid; }
  .itens .mais, .veu, .bandeja { display: none; }
  .tema { display: grid; place-items: center; margin-top: auto; min-height: 48px; border-radius: 14px; }
  .tema:hover { background: var(--trilho); }
  .tema :deep(.rotulo-tema) { display: none; }
  .eu { display: grid; place-items: center; margin-top: -12px; padding: 8px 0; border-radius: 16px; }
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
  .itens .so-grande { display: flex; }
  .tema { display: flex; justify-content: flex-start; padding: 0 14px; min-height: 44px; border-radius: 12px; font-size: .95rem; }
  .tema :deep(.rotulo-tema) { display: inline; }
  .tema :deep(.icone) { width: 20px; height: 20px; }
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
