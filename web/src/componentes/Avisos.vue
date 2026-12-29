<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { api, avisar } from '../estado';
import type { AvisoMontado, EstadoAvisos } from '../tipos';

/* ---------- O que este aparelho consegue ---------- */
const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const suporta = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const s = ref<EstadoAvisos | null>(null);
const inscrito = ref(false);
const permissao = ref<NotificationPermission | 'indisponivel'>(suporta ? Notification.permission : 'indisponivel');
const erro = ref(''), ocupado = ref('');
const previa = ref<AvisoMontado>({ titulo: 'Hoje: R$ 85,40 em 3 gastos', corpo: 'O maior foi Mercado (R$ 52,30). No mês, o dia a dia soma R$ 612,90. Amanhã vence: Internet (R$ 99,90).', tela: 'inicio', tag: 'diario' });

const situacao = computed(() => {
  if (s.value && !s.value.disponivel) return 'servidor';
  if (ios && !instalado) return 'instalar-ios';
  if (!suporta) return 'sem-suporte';
  if (permissao.value === 'denied') return 'bloqueado';
  return inscrito.value ? 'ativo' : 'inativo';
});

async function registro() {
  // Sem service worker (ex.: modo de desenvolvimento) o navigator.serviceWorker.ready nunca resolve.
  const r = await navigator.serviceWorker.getRegistration();
  if (!r) throw new Error('O app ainda não terminou de instalar neste navegador. Recarregue a página e tente de novo.');
  return r;
}
async function ler() {
  try {
    s.value = await api<EstadoAvisos>('avisos');
    if (suporta) inscrito.value = !!(await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription());
  } catch (e) { erro.value = (e as Error).message; }
}
onMounted(ler);

async function fazer(qual: string, acao: () => Promise<void>) {
  if (ocupado.value) return;
  ocupado.value = qual; erro.value = '';
  try { await acao(); } catch (e) { erro.value = (e as Error).message; } finally { ocupado.value = ''; }
}

/** A chave pública VAPID vem em base64url; o navegador quer bytes. */
function bytes(base64url: string) {
  const b = atob(base64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64url.length / 4) * 4, '='));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
function nomeAparelho() {
  const so = /Android/.test(ua) ? 'Android' : ios ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Linux';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : 'Safari';
  return `${nav} no ${so}`;
}

const ativar = () => fazer('ativar', async () => {
  permissao.value = await Notification.requestPermission();
  if (permissao.value !== 'granted') throw new Error(permissao.value === 'denied' ? 'Os avisos foram bloqueados. Libere nas configurações do navegador.' : 'Você não permitiu os avisos.');
  const r = await registro();
  const sub = (await r.pushManager.getSubscription()) ?? (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(s.value!.chave!) }));
  const j = sub.toJSON();
  s.value = await api<EstadoAvisos>('avisos/inscricao', 'POST', { endpoint: j.endpoint, keys: j.keys, aparelho: nomeAparelho() });
  inscrito.value = true;
  avisar('Avisos ligados neste aparelho');
});
const desativar = () => fazer('desativar', async () => {
  const sub = await (await registro()).pushManager.getSubscription();
  if (sub) { s.value = await api<EstadoAvisos>('avisos/inscricao', 'DELETE', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
  inscrito.value = false;
  avisar('Avisos desligados neste aparelho');
});

const config = reactive({ diario: true, semanal: true, mensal: true, carteiras: true, hora: 21 });
watch(s, (v) => { if (v) Object.assign(config, { diario: v.diario, semanal: v.semanal, mensal: v.mensal, carteiras: v.carteiras, hora: v.hora }); });
const pronto = computed(() => !!s.value);
const salvar = () => fazer('config', async () => { s.value = await api<EstadoAvisos>('avisos', 'PUT', { ...config }); avisar('Avisos salvos'); });
type Tipo = 'diario' | 'semanal' | 'mensal' | 'carteiras';
function alternar(campo: Tipo) { config[campo] = !config[campo]; void salvar(); }

const testar = (tipo: Tipo) => fazer(`teste-${tipo}`, async () => {
  const r = await api<{ enviados: number; aviso: AvisoMontado }>('avisos/teste', 'POST', { tipo });
  previa.value = r.aviso;
  avisar(r.enviados ? `Enviado para ${r.enviados} ${r.enviados === 1 ? 'aparelho' : 'aparelhos'}` : 'Prévia atualizada. Ligue os avisos para receber no celular.');
});

const TIPOS = [
  { id: 'diario', nome: 'Fim do dia', quando: 'Todo dia', texto: 'Quanto saiu hoje, o que vence amanhã e limites estourados' },
  { id: 'semanal', nome: 'Resumo da semana', quando: 'Domingo', texto: 'A semana no dia a dia, comparada com a anterior' },
  { id: 'mensal', nome: 'Fechamento do mês', quando: 'Dia 1', texto: 'Quanto saiu, quanto sobrou e onde mais gastou' },
  { id: 'carteiras', nome: 'Cartões e contas', quando: 'Dia sim, dia não', texto: 'Quanto cada cartão já soma no mês, faturas perto de vencer e limite apertado' },
] as const;
const quando = (t: (typeof TIPOS)[number]) => (t.id === 'carteiras' && s.value ? `${t.quando}, ${String(s.value.horaCarteiras).padStart(2, '0')}h` : t.quando);
const HORAS = Array.from({ length: 24 }, (_, h) => h);
</script>

<template>
  <section class="cartao avisos" aria-labelledby="avisos-titulo">
    <div class="topo">
      <h2 id="avisos-titulo">Avisos no celular</h2>
      <span v-if="situacao === 'ativo'" class="selo ligado"><i aria-hidden="true" />Ligados aqui</span>
    </div>

    <!-- Prévia: como o aviso aparece na tela do celular -->
    <div class="previa" aria-label="Prévia do aviso">
      <div class="notificacao">
        <img src="/icone-192.png" alt="" width="36" height="36" />
        <div>
          <p class="n-app">Meu controle <span>agora</span></p>
          <p class="n-titulo">{{ previa.titulo }}</p>
          <p class="n-corpo">{{ previa.corpo }}</p>
        </div>
      </div>
    </div>

    <!-- Estado deste aparelho -->
    <div v-if="situacao === 'servidor'" class="aviso-caixa">O servidor ainda não tem as chaves de aviso (VAPID). Veja o README para configurar.</div>
    <div v-else-if="situacao === 'instalar-ios'" class="aviso-caixa">
      <strong>No iPhone, instale o app primeiro.</strong> No Safari, toque em Compartilhar e em <em>Adicionar à Tela de Início</em>. Depois abra o app pelo ícone e volte aqui.
    </div>
    <div v-else-if="situacao === 'sem-suporte'" class="aviso-caixa">Este navegador não recebe avisos. Use o Chrome, o Edge ou o Firefox, ou o app instalado no iPhone.</div>
    <div v-else-if="situacao === 'bloqueado'" class="aviso-caixa">Os avisos estão bloqueados para este site. Libere em Configurações do navegador, em Notificações, e recarregue a página.</div>
    <button v-else-if="situacao === 'inativo'" class="botao" :disabled="!!ocupado || !s" @click="ativar">
      <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" /></svg>
      {{ ocupado === 'ativar' ? 'Ligando…' : 'Ligar avisos neste aparelho' }}
    </button>

    <!-- Quais avisos e em que hora (valem para todos os aparelhos) -->
    <template v-if="pronto && s?.disponivel">
      <ul class="tipos">
        <li v-for="t in TIPOS" :key="t.id">
          <div class="t-texto">
            <span class="t-nome">{{ t.nome }} <small>{{ quando(t) }}</small></span>
            <span class="t-desc">{{ t.texto }}</span>
            <button class="link t-ver" :disabled="!!ocupado" @click="testar(t.id)">{{ ocupado === `teste-${t.id}` ? 'Montando…' : situacao === 'ativo' ? 'Enviar agora' : 'Ver prévia' }}</button>
          </div>
          <button class="chave" role="switch" :aria-checked="config[t.id]" :aria-label="t.nome" :disabled="!!ocupado" @click="alternar(t.id)"><i /></button>
        </li>
      </ul>
      <label class="hora">
        <span>Horário dos outros avisos</span>
        <select v-model.number="config.hora" :disabled="!!ocupado" @change="salvar">
          <option v-for="h in HORAS" :key="h" :value="h">{{ String(h).padStart(2, '0') }}:00</option>
        </select>
      </label>
      <p class="suave rodape">
        {{ s.aparelhos ? `Chegam em ${s.aparelhos} ${s.aparelhos === 1 ? 'aparelho' : 'aparelhos'}.` : 'Nenhum aparelho recebendo ainda.' }}
        <button v-if="situacao === 'ativo'" class="link desligar" :disabled="!!ocupado" @click="desativar">Desligar neste aparelho</button>
      </p>
    </template>
    <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
  </section>
</template>

<style scoped>
.avisos { display: grid; gap: 16px; }
.topo { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.selo { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 99px; font-size: .78rem; font-weight: 620; color: var(--acento); background: var(--acento-suave); }
.selo i { width: 7px; height: 7px; border-radius: 50%; background: var(--acento); animation: pulso 2s ease-in-out infinite; }
@keyframes pulso { 50% { opacity: .35; } }

/* Prévia no estilo de uma notificação de celular, sobre um "papel de parede" */
.previa { padding: 18px 14px; border-radius: 18px;
  background: radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, var(--acento) 55%, #0b1020), transparent 60%),
              radial-gradient(90% 90% at 100% 100%, color-mix(in srgb, var(--parceladas) 60%, #0b1020), transparent 60%), #0b1020; }
.notificacao { display: grid; grid-template-columns: 36px 1fr; gap: 10px; padding: 12px; border-radius: 16px; color: #0f172a;
  background: rgb(255 255 255 / .86); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); box-shadow: 0 8px 24px -8px rgb(0 0 0 / .5); }
.notificacao img { border-radius: 9px; }
.n-app { display: flex; justify-content: space-between; font-size: .72rem; font-weight: 600; color: #475569; }
.n-app span { font-weight: 500; }
.n-titulo { font-size: .9rem; font-weight: 650; line-height: 1.3; }
.n-corpo { font-size: .82rem; line-height: 1.35; color: #334155; }

.aviso-caixa { padding: 14px; border-radius: 14px; font-size: .88rem; background: var(--trilho); }
.aviso-caixa strong { font-weight: 640; }

.tipos li { display: flex; align-items: center; gap: 14px; padding: 12px 0; }
.tipos li + li { border-top: 1px solid var(--linha); }
.t-texto { flex: 1; display: grid; gap: 1px; min-width: 0; }
.t-nome { font-weight: 600; }
.t-nome small { margin-left: 4px; padding: 1px 7px; border-radius: 99px; font-size: .72rem; font-weight: 560; color: var(--suave); background: var(--trilho); }
.t-desc { font-size: .82rem; color: var(--suave); }
.t-ver { justify-self: start; min-height: 30px; padding: 0; font-size: .84rem; }

/* Interruptor */
.chave { flex: none; position: relative; width: 46px; height: 28px; border-radius: 99px; background: color-mix(in srgb, var(--suave) 35%, var(--trilho)); transition: background .2s; }
.chave i { position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgb(0 0 0 / .25); transition: transform .22s cubic-bezier(.2, .8, .2, 1); }
.chave[aria-checked='true'] { background: var(--acento); }
.chave[aria-checked='true'] i { transform: translateX(18px); }
@media (prefers-reduced-motion: reduce) { .chave i, .selo i { transition: none; animation: none; } }

.hora { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-weight: 560; }
.hora select { min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--linha); background: var(--cartao); font-weight: 600; }
.rodape { font-size: .84rem; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; }
.desligar { padding: 0; color: var(--negativo); }
</style>
