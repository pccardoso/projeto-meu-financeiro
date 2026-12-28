<script setup lang="ts">
import { computed } from 'vue';
import IconeCarteira from '../componentes/IconeCarteira.vue';
import { abrirAba, estado } from '../estado';
import { dinheiro, nomeMes, nomeTipoCarteira } from '../formato';
import type { CarteiraResumo, Resumo } from '../tipos';

const { r } = defineProps<{ r: Resumo }>();
const ativas = computed(() => r.carteiras.filter((c) => c.ativa).sort((a, b) => b.total - a.total));
const inativas = computed(() => r.carteiras.filter((c) => !c.ativa));
const semCarteira = computed(() => {
  const soma = <T extends { valor: number; carteiraId: number | null }>(l: T[]) => l.filter((i) => !i.carteiraId).reduce((t, i) => t + i.valor, 0);
  return soma(r.gastos) + soma(r.fixas) + soma(r.parceladas);
});
const totalCarteiras = computed(() => r.carteiras.reduce((t, c) => t + c.total, 0));
const faltaParcelas = computed(() => r.carteiras.reduce((t, c) => t + c.faltaParcelas, 0));
const usoLimite = (c: CarteiraResumo) => (c.limite ? Math.min(c.usado / c.limite, 1.2) : 0);
const nivel = (c: CarteiraResumo) => { const u = c.limite ? c.usado / c.limite : 0; return u > 1 ? 'estourou' : u >= 0.8 ? 'alerta' : 'ok'; };
const rotuloTotal = (c: CarteiraResumo) => (c.tipo === 'credito' ? `Fatura de ${nomeMes(r.mes)}` : `Em ${nomeMes(r.mes)}`);
</script>

<template>
  <div class="carteira">
    <section class="cartao resumo-carteira">
      <div><p class="suave">Nos seus cartões e contas</p><p class="grande-num num total">{{ dinheiro(totalCarteiras) }}</p></div>
      <dl>
        <div><dt>Ainda falta pagar em parcelas</dt><dd class="num">{{ dinheiro(faltaParcelas) }}</dd></div>
        <div v-if="semCarteira"><dt>Sem cartão definido</dt><dd class="num">{{ dinheiro(semCarteira) }}</dd></div>
      </dl>
    </section>

    <div class="grade">
      <article v-for="c in ativas" :key="c.id" class="plastico" :style="{ '--c': c.cor }">
        <div class="frente">
          <div class="frente-topo">
            <IconeCarteira :tipo="c.tipo" claro />
            <button class="editar" :aria-label="`Editar ${c.nome}`" @click="estado.editarCarteira = { item: c }">
              <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" /></svg></button>
          </div>
          <p class="nome">{{ c.nome }}</p>
          <p class="tipo">{{ nomeTipoCarteira(c.tipo) }}<template v-if="c.diaVencimento">, vence dia {{ c.diaVencimento }}</template><template v-if="c.diaFechamento">, fecha dia {{ c.diaFechamento }}</template></p>
          <p class="rotulo">{{ rotuloTotal(c) }}</p>
          <p class="valor grande-num num">{{ dinheiro(c.total) }}</p>
        </div>
        <div class="verso">
          <dl class="partes">
            <div><dt><i class="fixas" />Fixas</dt><dd class="num">{{ dinheiro(c.fixas) }}</dd></div>
            <div><dt><i class="parceladas" />Parcelas</dt><dd class="num">{{ dinheiro(c.parcelas) }}</dd></div>
            <div><dt><i class="gastos" />Dia a dia</dt><dd class="num">{{ dinheiro(c.gastos) }}</dd></div>
          </dl>
          <div v-if="c.limite" class="limite" :class="nivel(c)">
            <div class="limite-texto">
              <span>Limite usado</span>
              <span class="num"><strong>{{ dinheiro(c.usado) }}</strong> de {{ dinheiro(c.limite) }}</span>
            </div>
            <div class="barra"><i :style="{ width: `${Math.min(usoLimite(c), 1) * 100}%` }" /></div>
            <small class="suave">{{ c.usado > c.limite ? `Passou ${dinheiro(c.usado - c.limite)} do limite.` : `Disponível: ${dinheiro(c.limite - c.usado)}` }}</small>
          </div>
          <p v-else-if="c.faltaParcelas" class="suave falta">Faltam {{ dinheiro(c.faltaParcelas) }} em parcelas neste cartão.</p>
          <button class="link ver" @click="abrirAba('gastos', c.id)">Ver {{ c.itens }} {{ c.itens === 1 ? 'lançamento' : 'lançamentos' }}</button>
        </div>
      </article>

      <button class="novo-plastico" @click="estado.editarCarteira = {}">
        <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        <strong>Novo cartão ou conta</strong>
        <small class="suave">Cartão de crédito, conta, empréstimo, consignado, fiado…</small>
      </button>
    </div>

    <section v-if="inativas.length" class="inativas">
      <h2>Fora de uso</h2>
      <ul>
        <li v-for="c in inativas" :key="c.id"><button @click="estado.editarCarteira = { item: c }">
          <IconeCarteira :tipo="c.tipo" /><span>{{ c.nome }}</span><small class="suave">{{ nomeTipoCarteira(c.tipo) }}</small><strong class="num">{{ dinheiro(c.total) }}</strong>
        </button></li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.carteira { display: grid; gap: 16px; }
.resumo-carteira { display: grid; gap: 14px; }
.resumo-carteira .suave { font-size: .88rem; }
.total { font-size: 2.2rem; line-height: 1.1; }
.resumo-carteira dl { display: grid; gap: 6px; }
.resumo-carteira dl div { display: flex; justify-content: space-between; gap: 12px; font-size: .9rem; }
.resumo-carteira dt { color: var(--suave); } .resumo-carteira dd { font-weight: 600; }

.grade { display: grid; gap: 14px; }
.plastico { border-radius: 22px; background: var(--cartao); border: 1px solid var(--linha); box-shadow: var(--sombra); overflow: hidden; }
.frente { position: relative; padding: 18px 20px 20px; color: #fff; overflow: hidden; isolation: isolate;
  background: linear-gradient(135deg, var(--c), color-mix(in srgb, var(--c) 55%, #0b1020)); }
.frente::after { content: ''; position: absolute; z-index: -1; width: 220px; height: 220px; right: -70px; top: -90px; border-radius: 50%; background: rgb(255 255 255 / .1); }
.frente-topo { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
.editar { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 11px; color: #fff; background: rgb(255 255 255 / .16); transition: background .15s; }
.editar:hover { background: rgb(255 255 255 / .28); }
.editar .icone { width: 18px; height: 18px; }
.nome { font-size: 1.1rem; font-weight: 650; letter-spacing: -.02em; }
.tipo { font-size: .8rem; opacity: .8; }
.rotulo { margin-top: 16px; font-size: .78rem; opacity: .8; }
.valor { font-size: 2rem; line-height: 1.1; }
.verso { display: grid; gap: 14px; padding: 16px 20px 12px; }
.partes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.partes dt { display: flex; align-items: center; gap: 6px; font-size: .76rem; color: var(--suave); }
.partes dt i { width: 7px; height: 7px; border-radius: 50%; }
.partes .fixas { background: var(--fixas); } .partes .parceladas { background: var(--parceladas); } .partes .gastos { background: var(--gastos); }
.partes dd { font-weight: 620; font-size: .92rem; }
.limite { display: grid; gap: 6px; --nivel: var(--acento); }
.limite.alerta { --nivel: var(--gastos); } .limite.estourou { --nivel: var(--negativo); }
.limite-texto { display: flex; justify-content: space-between; gap: 8px; font-size: .84rem; color: var(--suave); }
.limite-texto strong { color: var(--tinta); font-weight: 620; }
.barra { height: 8px; border-radius: 4px; background: var(--trilho); overflow: hidden; }
.barra i { display: block; height: 100%; border-radius: 4px; background: var(--nivel); transition: width .35s ease; }
.limite small { font-size: .8rem; }
.limite.estourou small { color: var(--negativo); font-weight: 560; }
.falta { font-size: .86rem; }
.ver { justify-self: start; padding: 0; }

.novo-plastico { display: grid; place-items: center; align-content: center; gap: 6px; min-height: 180px; padding: 20px; border-radius: 22px; text-align: center;
  border: 1.5px dashed color-mix(in srgb, var(--suave) 40%, var(--linha)); color: var(--acento); transition: background .15s, border-color .15s; }
.novo-plastico:hover { background: var(--acento-suave); border-color: var(--acento); }
.novo-plastico .icone { width: 28px; height: 28px; }
.novo-plastico strong { color: var(--tinta); font-weight: 620; }
.novo-plastico small { font-size: .82rem; max-width: 26ch; }

.inativas h2 { margin-bottom: 10px; color: var(--suave); }
.inativas ul { background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio); padding: 4px 16px; }
.inativas li + li { border-top: 1px solid var(--linha); }
.inativas button { display: grid; grid-template-columns: auto 1fr auto; grid-template-areas: 'i n v' 'i t v'; column-gap: 12px; align-items: center; width: 100%; padding: 10px 0; text-align: left; opacity: .75; }
.inativas button > :first-child { grid-area: i; } .inativas span { grid-area: n; font-weight: 560; } .inativas small { grid-area: t; font-size: .8rem; } .inativas strong { grid-area: v; }

@media (min-width: 720px) {
  .carteira { gap: 20px; }
  .resumo-carteira { grid-template-columns: 1fr auto; align-items: end; padding: 26px; }
  .resumo-carteira dl { min-width: 300px; }
  .total { font-size: 2.6rem; }
  .grade { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 18px; }
}
</style>
