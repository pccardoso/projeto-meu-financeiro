<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import IconeCategoria from '../componentes/IconeCategoria.vue';
import IconeCarteira from '../componentes/IconeCarteira.vue';
import { abrirAba, estado, irPara } from '../estado';
import { dinheiro, dinheiroCurto, mesCurto, nomeMes, somarMes, variacao } from '../formato';
import type { Resumo } from '../tipos';

const { r } = defineProps<{ r: Resumo }>();

/* ---------- Sobra e anel de comprometimento ---------- */
/* O valor "conta" até o número final quando o mês muda (respeita quem prefere menos movimento). */
const exibido = ref(0);
let quadro = 0;
watch(() => r.sobra, (alvo, antes) => {
  cancelAnimationFrame(quadro);
  const fim = Math.abs(alvo);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { exibido.value = fim; return; }
  const inicio = antes !== undefined && Math.sign(antes) === Math.sign(alvo) ? exibido.value : 0;
  const t0 = performance.now(), dur = 900;
  const passo = (t: number) => {
    const p = Math.min((t - t0) / dur, 1);
    exibido.value = Math.round(inicio + (fim - inicio) * (1 - (1 - p) ** 3));
    if (p < 1) quadro = requestAnimationFrame(passo);
  };
  quadro = requestAnimationFrame(passo);
}, { immediate: true });
onBeforeUnmount(() => cancelAnimationFrame(quadro));

const sobra = computed(() => {
  const v = exibido.value;
  return { inteiro: Math.floor(v / 100).toLocaleString('pt-BR'), centavos: String(v % 100).padStart(2, '0') };
});
const ANEL = 2 * Math.PI * 52;
const comprometido = computed(() => (r.entrou ? r.saiu / r.entrou : r.saiu ? 2 : 0));
const anel = computed(() => ({
  dentro: Math.min(comprometido.value, 1) * ANEL,
  passou: Math.min(Math.max(comprometido.value - 1, 0), 1) * ANEL,
}));

/* ---------- Rosca: para onde vai ---------- */
const partes = computed(() => [
  { aba: 'fixas' as const, nome: 'Contas fixas', valor: r.totais.fixas },
  { aba: 'parceladas' as const, nome: 'Parceladas', valor: r.totais.parceladas },
  { aba: 'gastos' as const, nome: 'Dia a dia', valor: r.totais.gastos },
]);
const ROSCA = 2 * Math.PI * 42;
const fatias = computed(() => {
  const total = partes.value.reduce((s, p) => s + p.valor, 0) || 1;
  let inicio = 0;
  return partes.value.map((p) => {
    const tam = (p.valor / total) * ROSCA;
    const f = { aba: p.aba, tam: Math.max(tam - (p.valor ? 3 : 0), 0), inicio };
    inicio += tam;
    return f;
  });
});
const pct = (v: number) => (r.entrou ? Math.round((v / r.entrou) * 100) : 0);
// Parte em foco (mouse na fatia ou na legenda): destaca a fatia e mostra o valor no centro.
const foco = ref<string | null>(null);
const focada = computed(() => partes.value.find((p) => p.aba === foco.value) ?? null);

/* ---------- Parcelas que acabam ---------- */
const acabando = computed(() => r.parceladas.filter((p) => p.numero === p.total));
const liberado = computed(() => acabando.value.reduce((s, p) => s + p.valor, 0));

/* ---------- Últimos gastos ---------- */
const recentes = computed(() => [...r.gastos].sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || b.id - a.id).slice(0, 5));
const dia = (d: string | null) => (d ? `, dia ${+d.slice(8, 10)}` : '');

/* ---------- Comparação com o mês anterior ---------- */
interface Insight { id: string; texto: string; detalhe: string; sobe: boolean }
const insights = computed<Insight[]>(() => {
  const a = r.anterior;
  if (!a) return [];
  const mesA = nomeMes(a.mes);
  const lista: Insight[] = [];
  const vTotal = variacao(r.saiu, a.saiu);
  if (vTotal !== null && vTotal !== 0)
    lista.push({ id: 'total', sobe: vTotal > 0, texto: `Saídas ${vTotal > 0 ? 'subiram' : 'caíram'} ${Math.abs(vTotal)}%`, detalhe: `${dinheiro(r.saiu)} agora, ${dinheiro(a.saiu)} em ${mesA}` });
  const antes = new Map(a.categorias.map((c) => [c.nome, c.valor]));
  const mudancas = r.categorias.map((c) => ({ nome: c.nome, agora: c.valor, antes: antes.get(c.nome) ?? 0 }))
    .concat(a.categorias.filter((c) => !r.categorias.some((x) => x.nome === c.nome)).map((c) => ({ nome: c.nome, agora: 0, antes: c.valor })))
    .map((c) => ({ ...c, dif: c.agora - c.antes }))
    .filter((c) => Math.abs(c.dif) >= 2000);
  const subiu = mudancas.filter((c) => c.dif > 0).sort((x, y) => y.dif - x.dif).slice(0, 2);
  const caiu = mudancas.filter((c) => c.dif < 0).sort((x, y) => x.dif - y.dif).slice(0, 2);
  for (const c of [...subiu, ...caiu]) {
    const v = variacao(c.agora, c.antes);
    lista.push({
      id: c.nome, sobe: c.dif > 0,
      texto: c.antes === 0 ? `${c.nome} apareceu este mês` : c.agora === 0 ? `Nada em ${c.nome} este mês` : `${c.nome} ${c.dif > 0 ? 'subiu' : 'caiu'} ${Math.abs(v ?? 0)}%`,
      detalhe: `${c.dif > 0 ? '+' : '−'}${dinheiro(Math.abs(c.dif))} em relação a ${mesA}`,
    });
  }
  return lista.slice(0, 4);
});

/* ---------- Cartões e metas ---------- */
const carteiras = computed(() => r.carteiras.filter((c) => c.ativa && c.total > 0).sort((a, b) => b.total - a.total).slice(0, 4));
const nivelCarteira = (usado: number, limite: number | null) => (!limite ? 'ok' : usado > limite ? 'estourou' : usado >= limite * 0.8 ? 'alerta' : 'ok');
const metas = computed(() => r.metas.slice(0, 3));

/* ---------- Categorias ---------- */
const limiteDe = (nome: string) => r.limites.find((l) => l.categoria === nome)?.valor ?? 0;
const nivelCat = (gasto: number, limite: number) => (!limite ? '' : gasto > limite ? 'estourou' : gasto >= limite * 0.8 ? 'alerta' : 'ok');
const todas = ref(false);
const categorias = computed(() => (todas.value ? r.categorias : r.categorias.slice(0, 6)));
const totalCat = computed(() => r.categorias.reduce((s, c) => s + c.valor, 0) || 1);

/* ---------- Projeção em área ---------- */
const ultimo = computed(() => r.projecao.at(-1));
const grafico = computed(() => {
  const vals = r.projecao.map((p) => p.guardado);
  const min = Math.min(0, ...vals), max = Math.max(1, ...vals);
  const n = vals.length;
  const pts = vals.map((v, i) => ({ x: ((i + 0.5) / n) * 100, y: 92 - ((v - min) / (max - min || 1)) * 80 }));
  let linha = '';
  pts.forEach((p, i) => {
    if (!i) { linha = `M${p.x} ${p.y}`; return; }
    const a = pts[i - 1], meio = (a.x + p.x) / 2;
    linha += ` C${meio} ${a.y} ${meio} ${p.y} ${p.x} ${p.y}`;
  });
  const area = pts.length ? `${linha} L${pts.at(-1)!.x} 100 L${pts[0].x} 100 Z` : '';
  return { pts, linha, area, n };
});
// Mês sob o mouse no gráfico de projeção.
const alvo = ref<number | null>(null);
const dica = computed(() => {
  if (alvo.value === null) return null;
  const i = alvo.value, p = grafico.value.pts[i], m = r.projecao[i];
  if (!p || !m) return null;
  const n = grafico.value.n;
  return { ...p, mes: m.mes, valor: m.guardado, desloc: n > 1 && i === 0 ? '-18%' : n > 1 && i === n - 1 ? '-82%' : '-50%' };
});
const mil = (c: number) => (c / 100000).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
</script>

<template>
  <div class="resumo">
    <!-- Sobra do mês -->
    <section class="cartao heroi" :class="r.sobra < 0 ? 'falta' : 'sobra'" aria-labelledby="sobra-titulo">
      <div class="heroi-texto">
        <p id="sobra-titulo" class="rotulo-heroi">
          {{ r.sobra < 0 ? 'Faltam' : 'Sobram' }} em {{ nomeMes(r.mes) }}
          <span class="selo"><i aria-hidden="true" />{{ r.sobra < 0 ? 'no vermelho' : 'no verde' }}</span>
        </p>
        <p class="valor" :aria-label="dinheiro(Math.abs(r.sobra))">
          <span class="moeda">R$</span><span class="grande-num inteiro">{{ sobra.inteiro }}</span><span class="grande-num centavos">,{{ sobra.centavos }}</span>
        </p>
      </div>
      <dl class="numeros">
          <div><dt><i class="ponto entra" />Entra</dt><dd class="num">{{ dinheiro(r.entrou) }}</dd></div>
          <div><dt><i class="ponto sai" />Já tem destino</dt><dd class="num">{{ dinheiro(r.saiu) }}</dd></div>
          <div v-if="r.faltaEmParcelas"><dt><i class="ponto parcela" />Falta em parcelas</dt><dd class="num">{{ dinheiro(r.faltaEmParcelas) }}</dd></div>
      </dl>
      <figure class="anel" :aria-label="`${Math.round(comprometido * 100)}% do que entra já tem destino`">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle class="anel-trilho" cx="60" cy="60" r="52" />
          <circle class="anel-dentro" cx="60" cy="60" r="52" :stroke-dasharray="`${anel.dentro} ${ANEL}`" />
          <circle v-if="anel.passou" class="anel-passou" cx="60" cy="60" r="52" :stroke-dasharray="`${anel.passou} ${ANEL}`" />
        </svg>
        <figcaption><strong class="num">{{ Math.round(comprometido * 100) }}%</strong><span>comprometido</span></figcaption>
      </figure>
    </section>

    <!-- Para onde vai -->
    <section class="cartao partes" aria-labelledby="partes-titulo">
      <div class="cartao-topo"><h2 id="partes-titulo">Para onde vai</h2></div>
      <div class="partes-corpo">
        <figure class="rosca">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle class="rosca-trilho" cx="50" cy="50" r="42" />
            <circle v-for="f in fatias" :key="f.aba" class="fatia" :class="{ focada: foco === f.aba, apagada: foco && foco !== f.aba }" cx="50" cy="50" r="42" :style="{ stroke: `var(--${f.aba})` }"
              :stroke-dasharray="`${f.tam} ${ROSCA}`" :stroke-dashoffset="-f.inicio"
              @mouseenter="foco = f.aba" @mouseleave="foco = null" @click="abrirAba(f.aba)" />
          </svg>
          <figcaption :key="foco ?? 'total'">
            <template v-if="focada"><span>{{ focada.nome }}</span><strong class="num">{{ dinheiroCurto(focada.valor) }}</strong><span class="num">{{ pct(focada.valor) }}% do que entra</span></template>
            <template v-else><span>Total</span><strong class="num">{{ dinheiroCurto(r.saiu) }}</strong></template>
          </figcaption>
        </figure>
        <ul class="legenda">
          <li v-for="p in partes" :key="p.aba" :class="{ apagada: foco && foco !== p.aba }"><button @click="abrirAba(p.aba)"
            @mouseenter="foco = p.aba" @mouseleave="foco = null" @focus="foco = p.aba" @blur="foco = null">
            <i :style="{ background: `var(--${p.aba})` }" />
            <span class="leg-nome">{{ p.nome }}</span>
            <strong class="num leg-valor">{{ dinheiro(p.valor) }}</strong>
            <span class="leg-pct num">{{ pct(p.valor) }}%</span>
          </button></li>
        </ul>
      </div>
    </section>

    <!-- Coluna lateral: parcelas acabando + últimos gastos -->
    <div class="lateral">
      <section class="cartao insights" aria-labelledby="ins-titulo">
        <div class="cartao-topo">
          <h2 id="ins-titulo">{{ r.anterior ? `Comparado a ${nomeMes(r.anterior.mes)}` : 'Comparativo' }}</h2>
          <button class="link" @click="irPara('comparar')">Ver comparativo</button>
        </div>
        <p v-if="!insights.length" class="suave ins-vazio">{{ r.anterior ? `Gastos parecidos com os de ${nomeMes(r.anterior.mes)}.` : 'Veja a evolução dos meses e onde você mais gasta no geral.' }}</p>
        <ul v-else>
          <li v-for="n in insights" :key="n.id" :class="{ sobe: n.sobe }">
            <span class="seta" aria-hidden="true"><svg class="icone" viewBox="0 0 24 24"><path :d="n.sobe ? 'M7 17 17 7M9 7h8v8' : 'M7 7l10 10M17 9v8H9'" /></svg></span>
            <span class="ins-texto">{{ n.texto }}</span><small class="suave">{{ n.detalhe }}</small>
          </li>
        </ul>
      </section>

      <section v-if="carteiras.length" class="cartao mini-carteiras" aria-labelledby="cart-titulo">
        <div class="cartao-topo"><h2 id="cart-titulo">Cartões e contas</h2><button class="link" @click="irPara('carteira')">Ver carteira</button></div>
        <ul>
          <li v-for="c in carteiras" :key="c.id" :class="nivelCarteira(c.usado, c.limite)"><button @click="abrirAba('gastos', c.id)">
            <IconeCarteira :tipo="c.tipo" :tamanho="36" :style="{ '--acento': c.cor, '--acento-suave': `color-mix(in srgb, ${c.cor} 14%, var(--cartao))` }" />
            <span class="mc-nome">{{ c.nome }}</span>
            <small class="suave mc-sub">{{ c.diaVencimento ? `Vence dia ${c.diaVencimento}` : `${c.itens} lançamentos` }}</small>
            <strong class="num mc-valor">{{ dinheiro(c.total) }}</strong>
            <div v-if="c.limite" class="mc-barra"><i :style="{ width: `${Math.min(100, (c.usado / c.limite) * 100)}%` }" /></div>
          </button></li>
        </ul>
      </section>

      <section v-if="acabando.length" class="cartao alivio">
        <span class="alivio-icone" aria-hidden="true"><svg class="icone" viewBox="0 0 24 24"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg></span>
        <div>
          <h2>{{ acabando.length }} {{ acabando.length === 1 ? 'parcela acaba' : 'parcelas acabam' }} em {{ nomeMes(r.mes) }}</h2>
          <p class="suave">Em {{ nomeMes(somarMes(r.mes, 1)) }} sobram <strong class="num">{{ dinheiro(liberado) }}</strong> a mais por isso.</p>
        </div>
      </section>

      <section class="cartao recentes" aria-labelledby="recentes-titulo">
        <div class="cartao-topo"><h2 id="recentes-titulo">Últimos gastos</h2><button class="link" @click="abrirAba('gastos')">Ver todos</button></div>
        <ul v-if="recentes.length">
          <li v-for="g in recentes" :key="g.id"><button @click="estado.edicao = { tipo: 'gasto', item: g }">
            <IconeCategoria class="avatar" :nome="g.categoria" :tamanho="38" />
            <span class="rec-nome">{{ g.descricao || g.categoria }}</span>
            <small class="rec-sub">{{ g.categoria }}{{ dia(g.data) }}</small>
            <strong class="num rec-valor">{{ dinheiro(g.valor) }}</strong>
          </button></li>
        </ul>
        <p v-else class="suave vazio">Nenhum gasto lançado em {{ nomeMes(r.mes) }} ainda.</p>
      </section>
    </div>

    <!-- Projeção do guardado -->
    <section v-if="ultimo" class="cartao projecao" aria-labelledby="proj-titulo">
      <div class="cartao-topo proj-topo">
        <div>
          <h2 id="proj-titulo">Guardado até {{ nomeMes(ultimo.mes) }}</h2>
          <p class="suave">Se nada novo aparecer, já descontando o dia a dia estimado. Em mil reais.</p>
        </div>
        <p class="proj-final"><strong class="grande-num num" :class="{ negativo: ultimo.guardado < 0 }">{{ dinheiroCurto(ultimo.guardado) }}</strong></p>
      </div>
      <div class="grafico" :style="{ '--n': grafico.n }">
        <i v-for="(p, i) in r.projecao" v-show="p.mes === r.mes" :key="`d${p.mes}`" class="destaque-col" :style="{ gridColumn: i + 1 }" />
        <i v-if="alvo !== null && r.projecao[alvo]?.mes !== r.mes" class="destaque-col sob-mouse" :style="{ gridColumn: alvo + 1 }" />
        <span v-for="(p, i) in r.projecao" :key="`v${p.mes}`" class="g-valor num" :class="{ agora: p.mes === r.mes, negativo: p.guardado < 0 }" :style="{ gridColumn: i + 1 }">{{ mil(p.guardado) }}</span>
        <div class="area">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="grad-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acento)" stop-opacity=".28" /><stop offset="1" stop-color="var(--acento)" stop-opacity="0" /></linearGradient></defs>
            <path :d="grafico.area" fill="url(#grad-area)" />
            <path :d="grafico.linha" class="linha" />
          </svg>
          <i v-if="dica" class="g-guia" :style="{ left: `${dica.x}%`, top: `${dica.y}%` }" />
          <i v-for="(p, i) in grafico.pts" :key="i" class="g-ponto" :class="{ agora: r.projecao[i].mes === r.mes, foco: alvo === i }" :style="{ left: `${p.x}%`, top: `${p.y}%` }" />
          <div v-if="dica" :key="alvo ?? -1" class="g-dica" :style="{ left: `${dica.x}%`, top: `${dica.y}%`, '--desloc': dica.desloc }">
            <span>{{ nomeMes(dica.mes) }}</span>
            <strong class="num" :class="{ negativo: dica.valor < 0 }">{{ dinheiro(dica.valor) }}</strong>
          </div>
        </div>
        <i v-for="(p, i) in r.projecao" :key="`a${p.mes}`" class="g-alvo" :style="{ gridColumn: i + 1 }" aria-hidden="true"
          @mouseenter="alvo = i" @mouseleave="alvo = null" @click="alvo = alvo === i ? null : i" />
        <span v-for="(p, i) in r.projecao" :key="`m${p.mes}`" class="g-mes" :class="{ agora: p.mes === r.mes }" :style="{ gridColumn: i + 1 }">{{ mesCurto(p.mes) }}</span>
      </div>
    </section>

    <!-- Metas -->
    <section class="cartao mini-metas" aria-labelledby="metas-titulo">
      <div class="cartao-topo"><h2 id="metas-titulo">Metas</h2><button class="link" @click="irPara('metas')">{{ metas.length ? 'Ver todas' : 'Criar meta' }}</button></div>
      <ul v-if="metas.length">
        <li v-for="m in metas" :key="m.id" :style="{ '--c': m.cor }"><button @click="estado.editarMeta = { item: m }">
          <span class="mm-nome">{{ m.nome }}</span>
          <span class="num mm-pct">{{ Math.min(100, Math.round((m.guardado / m.alvo) * 100)) }}%</span>
          <div class="mm-barra"><i :style="{ width: `${Math.min(100, (m.guardado / m.alvo) * 100)}%` }" /></div>
          <small class="suave">{{ dinheiro(m.guardado) }} de {{ dinheiro(m.alvo) }}<template v-if="m.porMes && m.falta">, guarde {{ dinheiro(m.porMes) }}/mês</template></small>
        </button></li>
      </ul>
      <p v-else class="suave">Crie uma meta, como uma reserva ou uma viagem, e acompanhe o progresso aqui.</p>
    </section>

    <!-- Categorias -->
    <section v-if="r.categorias.length" class="cartao categorias" aria-labelledby="cat-titulo">
      <div class="cartao-topo"><h2 id="cat-titulo">Por categoria</h2>
        <button v-if="r.categorias.length > 6" class="link" @click="todas = !todas">{{ todas ? 'Mostrar menos' : `Ver todas (${r.categorias.length})` }}</button></div>
      <ul>
        <li v-for="c in categorias" :key="c.nome" :class="nivelCat(c.valor, limiteDe(c.nome))">
          <IconeCategoria class="cat-icone" :nome="c.nome" :tamanho="34" />
          <span class="cat-nome">{{ c.nome }}</span>
          <span class="cat-pct num">{{ Math.round((c.valor / totalCat) * 100) }}%</span>
          <strong class="num">{{ dinheiro(c.valor) }}<small v-if="limiteDe(c.nome)" class="cat-limite"> de {{ dinheiroCurto(limiteDe(c.nome)) }}</small></strong>
          <div class="barra"><i :style="{ width: `${limiteDe(c.nome) ? Math.min(100, (c.valor / limiteDe(c.nome)) * 100) : (c.valor / r.categorias[0].valor) * 100}%` }" /></div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.resumo { display: grid; gap: 14px; }
.lateral { display: grid; gap: 14px; align-content: start; }

/* ---------- Herói ---------- */
.heroi { position: relative; overflow: hidden; display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'texto anel' 'numeros numeros';
  align-items: center; align-content: center; column-gap: 16px; padding: 22px; isolation: isolate;
  --tom: var(--positivo); --tom-2: var(--entradas);
  background: radial-gradient(130% 120% at 100% 0%, color-mix(in srgb, var(--tom) 13%, var(--cartao)) 0%, var(--cartao) 62%);
  box-shadow: var(--sombra), inset 0 0 0 1px color-mix(in srgb, var(--tom) 22%, transparent); }
.heroi.falta { --tom: var(--negativo); --tom-2: var(--gastos); animation: alerta 2.8s ease-in-out infinite; }

/* Aurora: manchas de cor que flutuam devagar atrás do conteúdo */
.heroi::before { content: ''; position: absolute; inset: -45%; z-index: -1; pointer-events: none; filter: blur(28px);
  background:
    radial-gradient(28% 32% at 28% 32%, color-mix(in srgb, var(--tom) 30%, transparent), transparent 70%),
    radial-gradient(24% 28% at 72% 62%, color-mix(in srgb, var(--tom-2) 22%, transparent), transparent 70%),
    radial-gradient(20% 22% at 55% 20%, color-mix(in srgb, var(--tom) 18%, transparent), transparent 70%);
  animation: aurora 16s ease-in-out infinite alternate; }
.falta::before { animation-duration: 9s; }
/* Brilho: uma faixa de luz que atravessa o card de tempos em tempos */
.heroi::after { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 45%; z-index: -1; pointer-events: none;
  background: linear-gradient(105deg, transparent, color-mix(in srgb, var(--tom) 16%, transparent) 50%, transparent);
  transform: translateX(-120%) skewX(-12deg); animation: brilho 7s 1s ease-in-out infinite; }
@keyframes aurora {
  0% { transform: translate(-6%, -4%) rotate(0deg) scale(1); }
  50% { transform: translate(5%, 3%) rotate(20deg) scale(1.12); }
  100% { transform: translate(8%, -5%) rotate(40deg) scale(1.04); }
}
@keyframes brilho { 0%, 55% { transform: translateX(-120%) skewX(-12deg); } 100% { transform: translateX(340%) skewX(-12deg); } }
@keyframes alerta {
  0%, 100% { box-shadow: var(--sombra), inset 0 0 0 1px color-mix(in srgb, var(--tom) 22%, transparent), 0 0 0 0 color-mix(in srgb, var(--tom) 0%, transparent); }
  50% { box-shadow: var(--sombra), inset 0 0 0 1px color-mix(in srgb, var(--tom) 45%, transparent), 0 0 26px -4px color-mix(in srgb, var(--tom) 40%, transparent); }
}

.heroi-texto { grid-area: texto; min-width: 0; }
.rotulo-heroi { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; color: var(--suave); font-weight: 550; font-size: .92rem; }
.rotulo-heroi::first-letter { text-transform: uppercase; }
.selo { display: inline-flex; align-items: center; gap: 6px; padding: 2px 9px; border-radius: 99px; font-size: .75rem; font-weight: 650;
  color: var(--tom); background: color-mix(in srgb, var(--tom) 13%, transparent); }
.selo i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; animation: pulsar 1.8s ease-out infinite; }
@keyframes pulsar { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--tom) 60%, transparent); } 100% { box-shadow: 0 0 0 7px transparent; } }
@media (prefers-reduced-motion: reduce) { .heroi, .heroi::before, .heroi::after, .selo i { animation: none; } }
.valor { display: flex; align-items: baseline; margin-top: 6px; line-height: 1; }
.moeda { font-size: 1.1rem; font-weight: 600; color: var(--suave); margin-right: 6px; align-self: flex-start; margin-top: .5em; }
.inteiro { font-size: clamp(2.8rem, 13vw, 4rem); }
.centavos { font-size: clamp(1.3rem, 5.5vw, 1.7rem); color: var(--suave); }
.inteiro { color: var(--tom); }
.centavos { color: color-mix(in srgb, var(--tom) 70%, var(--suave)); }
.numeros { grid-area: numeros; display: grid; gap: 8px; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--linha); }
.numeros div { display: flex; justify-content: space-between; gap: 12px; font-size: .9rem; }
.numeros dt { display: flex; align-items: center; gap: 8px; color: var(--suave); white-space: nowrap; }
.numeros dd { font-weight: 600; }
.ponto { width: 8px; height: 8px; border-radius: 50%; }
.ponto.entra { background: var(--entradas); } .ponto.sai { background: var(--acento); } .ponto.parcela { background: var(--parceladas); }

.anel { grid-area: anel; position: relative; width: 104px; height: 104px; }
.anel svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.anel circle { fill: none; stroke-width: 11; stroke-linecap: round; }
.anel-trilho { stroke: var(--trilho); }
.anel-dentro { stroke: var(--acento); animation: desenhar .9s cubic-bezier(.2, .8, .2, 1) both; }
.anel-passou { stroke: var(--negativo); animation: desenhar .9s .5s cubic-bezier(.2, .8, .2, 1) both; }
@keyframes desenhar { from { stroke-dasharray: 0 999; } }
.anel svg { transition: transform .35s cubic-bezier(.2, .8, .2, 1); }
.anel:hover svg { transform: rotate(-90deg) scale(1.06); }
.anel circle { transition: filter .3s; }
.anel:hover .anel-dentro { filter: drop-shadow(0 0 5px color-mix(in srgb, var(--acento) 55%, transparent)); }
.anel:hover .anel-passou { filter: drop-shadow(0 0 5px color-mix(in srgb, var(--negativo) 55%, transparent)); }
.anel figcaption { pointer-events: none; }
.anel figcaption { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; line-height: 1.1; }
.anel strong { font-size: 1.35rem; font-weight: 660; letter-spacing: -.03em; }
.anel span { font-size: .68rem; color: var(--suave); }

/* ---------- Rosca ---------- */
.partes-corpo { display: flex; align-items: center; gap: 18px; }
.rosca { position: relative; flex: none; width: 118px; height: 118px; }
.rosca svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.rosca circle { fill: none; stroke-width: 13; }
.rosca-trilho { stroke: var(--trilho); }
.fatia { cursor: pointer; transition: stroke-width .3s cubic-bezier(.2, .8, .2, 1), opacity .25s, filter .3s; }
.fatia.focada { stroke-width: 17; filter: brightness(1.08) saturate(1.1); }
.fatia.apagada { opacity: .3; }
.rosca figcaption { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; line-height: 1.15; pointer-events: none;
  animation: surgir .25s ease-out; }
.rosca figcaption span { font-size: .7rem; color: var(--suave); }
.legenda li { transition: opacity .25s; }
.legenda li.apagada { opacity: .45; }
@keyframes surgir { from { opacity: 0; transform: scale(.92); } }
.rosca figcaption strong { font-size: .98rem; font-weight: 650; letter-spacing: -.02em; }
.legenda { flex: 1; min-width: 0; display: grid; gap: 2px; }
.legenda button { display: grid; grid-template-columns: 10px 1fr auto; grid-template-areas: 'c n p' 'c v v'; align-items: center; column-gap: 10px;
  width: 100%; padding: 8px 10px; margin: 0 -10px; border-radius: 12px; text-align: left; transition: background .15s; box-sizing: content-box; }
.legenda button:hover { background: var(--trilho); }
.legenda i { grid-area: c; width: 10px; height: 10px; border-radius: 3px; align-self: start; margin-top: 6px; }
.leg-nome { grid-area: n; font-size: .85rem; color: var(--suave); }
.leg-valor { grid-area: v; font-weight: 620; }
.leg-pct { grid-area: p; font-size: .78rem; font-weight: 600; color: var(--suave); }

/* ---------- Alívio ---------- */
.alivio { display: flex; gap: 14px; align-items: flex-start; background: linear-gradient(135deg, var(--acento-suave), var(--cartao) 75%); }
.alivio-icone { display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 12px; background: var(--acento); color: var(--sobre-acento); }
.alivio h2 { font-size: 1rem; margin-bottom: 2px; }
.alivio h2::first-letter { text-transform: uppercase; }
.alivio p { font-size: .9rem; }
.alivio strong { color: var(--tinta); }

/* ---------- Últimos gastos ---------- */
.recentes .cartao-topo { margin-bottom: 6px; }
.recentes li + li { border-top: 1px solid var(--linha); }
.recentes li button { display: grid; grid-template-columns: 38px minmax(0, 1fr) auto; grid-template-areas: 'a n v' 'a s v'; column-gap: 12px; align-items: center;
  width: 100%; padding: 10px 0; text-align: left; }
.recentes li button:hover .rec-nome { color: var(--acento); }
.avatar { grid-area: a; }
.rec-nome { grid-area: n; font-weight: 560; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color .15s; }
.rec-sub { grid-area: s; font-size: .8rem; color: var(--suave); }
.rec-valor { grid-area: v; font-weight: 620; }
.vazio { padding: 8px 0; }

/* ---------- Projeção ---------- */
.proj-topo { align-items: flex-start; }
.proj-topo .suave { font-size: .84rem; margin-top: 3px; max-width: 46ch; }
.proj-final strong { font-size: 1.6rem; }
.grafico { position: relative; display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); grid-template-rows: auto 150px auto; margin-top: 4px; }
.destaque-col { grid-row: 1 / -1; border-radius: 12px; background: var(--acento-suave); }
.g-valor { grid-row: 1; z-index: 1; padding: 8px 0 4px; text-align: center; font-size: .72rem; color: var(--suave); }
.g-mes { grid-row: 3; z-index: 1; padding: 8px 0; text-align: center; font-size: .75rem; color: var(--suave); }
.g-valor.agora, .g-mes.agora { color: var(--acento); font-weight: 650; }
.area { grid-row: 2; grid-column: 1 / -1; position: relative; }
.area svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.linha { fill: none; stroke: var(--acento); stroke-width: 2.5; vector-effect: non-scaling-stroke; stroke-linecap: round; }
.g-ponto { position: absolute; width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px; border-radius: 50%; background: var(--cartao); border: 2px solid var(--acento); }
.g-ponto.agora { width: 13px; height: 13px; margin: -6.5px 0 0 -6.5px; background: var(--acento); box-shadow: 0 0 0 4px color-mix(in srgb, var(--acento) 22%, transparent); }
.g-ponto { transition: transform .25s cubic-bezier(.2, .8, .2, 1), box-shadow .25s; }
.g-ponto.foco { z-index: 2; transform: scale(1.5); background: var(--acento); box-shadow: 0 0 0 5px color-mix(in srgb, var(--acento) 20%, transparent); }
.destaque-col.sob-mouse { background: color-mix(in srgb, var(--acento-suave) 55%, transparent); animation: surgir-col .2s ease-out; }
@keyframes surgir-col { from { opacity: 0; } }
.g-alvo { grid-row: 1 / -1; z-index: 2; cursor: crosshair; }
.g-guia { position: absolute; bottom: 0; width: 0; border-left: 1.5px dashed color-mix(in srgb, var(--acento) 55%, transparent); pointer-events: none; animation: surgir-col .2s ease-out; }
.g-dica { position: absolute; z-index: 3; display: grid; gap: 1px; padding: 7px 11px; border-radius: 12px; white-space: nowrap; pointer-events: none;
  background: var(--cartao); box-shadow: var(--sombra-alta), inset 0 0 0 1px var(--linha);
  transform: translate(var(--desloc), calc(-100% - 14px)); animation: dica .22s cubic-bezier(.2, .8, .2, 1); }
.g-dica span { font-size: .72rem; color: var(--suave); }
.g-dica span::first-letter { text-transform: uppercase; }
.g-dica strong { font-size: .95rem; font-weight: 660; }
.g-dica strong.negativo { color: var(--negativo); }
@keyframes dica { from { opacity: 0; transform: translate(var(--desloc), calc(-100% - 6px)); } }

/* ---------- Comparação ---------- */
.insights ul { display: grid; gap: 12px; }
.insights li { display: grid; grid-template-columns: 32px 1fr; column-gap: 12px; align-items: center; }
.seta { grid-row: span 2; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; color: var(--acento); background: var(--acento-suave); }
.sobe .seta { color: var(--negativo); background: color-mix(in srgb, var(--negativo) 11%, var(--cartao)); }
.seta .icone { width: 17px; height: 17px; stroke-width: 2.2; }
.ins-texto { font-weight: 580; font-size: .93rem; }
.insights small { font-size: .8rem; }
.ins-vazio { font-size: .9rem; }

/* ---------- Cartões e contas ---------- */
.mini-carteiras .cartao-topo { margin-bottom: 6px; }
.mini-carteiras li + li { border-top: 1px solid var(--linha); }
.mini-carteiras li button { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; grid-template-areas: 'i n v' 'i s v' 'b b b'; column-gap: 12px; align-items: center; width: 100%; padding: 10px 0; text-align: left; }
.mini-carteiras li button > :first-child { grid-area: i; }
.mc-nome { grid-area: n; font-weight: 560; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mc-sub { grid-area: s; font-size: .8rem; } .mc-valor { grid-area: v; font-weight: 620; }
.mc-barra { grid-area: b; height: 5px; margin-top: 8px; border-radius: 3px; background: var(--trilho); overflow: hidden; --nivel: var(--acento); }
.alerta .mc-barra { --nivel: var(--gastos); } .estourou .mc-barra { --nivel: var(--negativo); }
.mc-barra i { display: block; height: 100%; background: var(--nivel); border-radius: 3px; }

/* ---------- Metas ---------- */
.mini-metas ul { display: grid; gap: 14px; }
.mini-metas li button { display: grid; grid-template-columns: 1fr auto; gap: 5px 10px; width: 100%; text-align: left; }
.mm-nome { font-weight: 580; } .mm-pct { font-weight: 640; color: var(--c); }
.mm-barra { grid-column: 1 / -1; height: 8px; border-radius: 4px; background: var(--trilho); overflow: hidden; }
.mm-barra i { display: block; height: 100%; border-radius: 4px; background: var(--c); }
.mini-metas small { grid-column: 1 / -1; font-size: .8rem; }
.mini-metas > .suave { font-size: .9rem; }

/* ---------- Categorias ---------- */
.categorias li.alerta .barra i { background: var(--gastos); }
.categorias li.estourou .barra i { background: var(--negativo); }
.categorias li.estourou strong { color: var(--negativo); }
.cat-limite { font-size: .76rem; font-weight: 500; color: var(--suave); }
.categorias ul { display: grid; gap: 14px; }
.categorias li { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto auto; gap: 6px 12px; align-items: center; font-size: .92rem; }
.cat-icone { grid-row: span 2; }
.cat-nome { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cat-pct { font-size: .8rem; color: var(--suave); }
.categorias strong { font-weight: 600; min-width: 92px; text-align: right; }
.barra { grid-column: 2 / -1; height: 6px; border-radius: 3px; background: var(--trilho); overflow: hidden; }
.barra i { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, var(--acento), color-mix(in srgb, var(--acento) 55%, var(--entradas))); transition: width .35s ease, filter .25s; }
.categorias li { padding: 6px 8px; margin: -6px -8px; border-radius: 14px; transition: background .2s; }
.categorias li:hover { background: color-mix(in srgb, var(--trilho) 70%, transparent); }
.cat-icone, .barra { transition: transform .25s cubic-bezier(.2, .8, .2, 1); }
.categorias li:hover .cat-icone { transform: scale(1.1) rotate(-4deg); }
.categorias li:hover .barra { transform: scaleY(1.5); }
.categorias li:hover .barra i { filter: brightness(1.12) saturate(1.15); }
.mm-barra i, .mc-barra i { transition: filter .25s; }
.mini-metas li button:hover .mm-barra i, .mini-carteiras li button:hover .mc-barra i { filter: brightness(1.12); }

@media (prefers-reduced-motion: reduce) {
  .anel svg, .fatia, .g-ponto, .cat-icone, .barra { transition: none; }
  .g-dica, .g-guia, .rosca figcaption, .destaque-col.sob-mouse { animation: none; }
}

/* ---------- Tablet ---------- */
@media (min-width: 720px) {
  .resumo { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-areas: 'heroi heroi' 'partes partes' 'projecao projecao' 'categorias lateral' 'metas lateral'; gap: 18px; align-items: start; }
  .heroi { grid-area: heroi; padding: 30px; column-gap: 28px; grid-template-areas: 'texto anel' 'numeros anel'; }
  .numeros { border-top: 0; padding-top: 0; margin-top: 22px; }
  .partes { grid-area: partes; } .lateral { grid-area: lateral; gap: 18px; } .projecao { grid-area: projecao; } .categorias { grid-area: categorias; } .mini-metas { grid-area: metas; }
  .cartao { padding: 24px; }
  .inteiro { font-size: 4.4rem; } .centavos { font-size: 1.9rem; }
  .numeros { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 20px; }
  .numeros div { flex-direction: column; gap: 2px; }
  .numeros dd { font-size: 1.05rem; }
  .anel { width: 150px; height: 150px; }
  .anel strong { font-size: 1.7rem; } .anel span { font-size: .76rem; }
  .partes-corpo { gap: 32px; }
  .rosca { width: 150px; height: 150px; }
  .legenda { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
  .grafico { grid-template-rows: auto 180px auto; }
}

/* ---------- Desktop: bento ---------- */
@media (min-width: 1120px) {
  .resumo { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); grid-template-areas: 'heroi partes' 'projecao lateral' 'categorias lateral' 'metas lateral'; gap: 20px; }
  .heroi, .partes { align-self: stretch; }
  .heroi { padding: 32px; }
  .inteiro { font-size: 4.8rem; }
  .partes .partes-corpo { flex-direction: column; align-items: stretch; gap: 20px; }
  .rosca { width: 140px; height: 140px; align-self: center; }
  .legenda { grid-auto-flow: row; gap: 0; }
  .legenda button { grid-template-columns: 10px 1fr auto auto; grid-template-areas: 'c n v p'; }
  .legenda i { align-self: center; margin-top: 0; }
  .leg-nome { font-size: .92rem; color: var(--tinta); }
  .leg-pct { min-width: 40px; text-align: right; }
  .grafico { grid-template-rows: auto 200px auto; }
}
</style>
