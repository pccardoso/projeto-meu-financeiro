import { calcularMes, Dados, resumirCarteiras, somarMes, somarPorCategoria } from '../financas/calculo';

/** Um aviso pronto para virar notificação no celular. */
export interface Aviso { titulo: string; corpo: string; tela: string; tag: string }

const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const dinheiro = (centavos: number) => real.format(centavos / 100).replace(/ /g, ' ');
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeMes = (mes: string) => MESES[+mes.slice(5, 7) - 1];
const Maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Data e hora "de parede" no fuso do app, sem depender do fuso do servidor. */
export function agoraNoFuso(fuso: string, agora = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short',
  }).formatToParts(agora).map((x) => [x.type, x.value]));
  const data = `${p.year}-${p.month}-${p.day}`;
  return { data, mes: data.slice(0, 7), dia: +p.day, hora: +p.hour, domingo: p.weekday === 'Sun' };
}

/** Soma dias a uma data AAAA-MM-DD (em UTC, só aritmética de calendário). */
export function somarDias(data: string, n: number) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Quantos dias vão de uma data AAAA-MM-DD a outra. */
export const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

const somaValores = (l: { valor: number }[]) => l.reduce((t, x) => t + x.valor, 0);
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Fim do dia: quanto saiu hoje, o que vence amanhã e limites estourando. */
export function avisoDiario(d: Dados, data: string): Aviso {
  const mes = data.slice(0, 7);
  const hoje = d.gastos.filter((g) => g.data === data);
  const total = somaValores(hoje);
  const partes: string[] = [];

  if (hoje.length) {
    const maior = [...hoje].sort((a, b) => b.valor - a.valor)[0];
    if (hoje.length > 1) partes.push(`O maior foi ${maior.descricao || maior.categoria} (${dinheiro(maior.valor)}).`);
    const noMes = somaValores(d.gastos.filter((g) => g.mes === mes));
    partes.push(`No mês, o dia a dia soma ${dinheiro(noMes)}.`);
  } else {
    partes.push('Gastou alguma coisa? Anote agora, enquanto lembra.');
  }

  // O que vence amanhã: contas fixas e parcelas com dia, e faturas de cartão.
  const amanha = somarDias(data, 1);
  const mesAmanha = amanha.slice(0, 7), diaAmanha = +amanha.slice(8, 10);
  const m = calcularMes(d, mesAmanha);
  const vence = [...m.fixas, ...m.parceladas].filter((i) => i.dia === diaAmanha).map((i) => `${i.nome} (${dinheiro(i.valor)})`);
  for (const c of d.carteiras ?? []) if (c.ativa && c.tipo === 'credito' && c.diaVencimento === diaAmanha) vence.push(`fatura do ${c.nome}`);
  if (vence.length) partes.push(`Amanhã vence: ${vence.slice(0, 3).join(', ')}${vence.length > 3 ? ` e mais ${vence.length - 3}` : ''}.`);

  // Limites por categoria já passados ou quase.
  const porCategoria = somarPorCategoria(calcularMes(d, mes));
  const estourou = (d.limites ?? []).filter((l) => (porCategoria.get(l.categoria) ?? 0) > l.valor).map((l) => l.categoria);
  if (estourou.length) partes.push(`Passou do limite: ${estourou.slice(0, 2).join(' e ')}.`);

  return {
    titulo: hoje.length ? `Hoje: ${dinheiro(total)} em ${plural(hoje.length, 'gasto', 'gastos')}` : 'Nenhum gasto anotado hoje',
    corpo: partes.join(' '),
    tela: hoje.length ? 'contas' : 'inicio',
    tag: 'diario',
  };
}

/** Domingo: a semana (segunda a domingo) no dia a dia, comparada com a anterior. */
export function avisoSemanal(d: Dados, domingo: string): Aviso {
  const inicio = somarDias(domingo, -6);
  const naSemana = (de: string, ate: string) => d.gastos.filter((g) => g.data && g.data >= de && g.data <= ate);
  const semana = naSemana(inicio, domingo);
  const antes = naSemana(somarDias(inicio, -7), somarDias(inicio, -1));
  const total = somaValores(semana), totalAntes = somaValores(antes);
  const partes: string[] = [];

  if (!semana.length) {
    return { titulo: 'Semana sem gastos anotados', corpo: 'Nada no dia a dia de segunda a domingo. Se gastou algo, lance agora para o mês fechar certo.', tela: 'contas', tag: 'semanal' };
  }
  if (antes.length) {
    const dif = total - totalAntes;
    partes.push(Math.abs(dif) < 100 ? 'Praticamente igual à semana passada.' : `${dinheiro(Math.abs(dif))} a ${dif > 0 ? 'mais' : 'menos'} que a semana passada.`);
  }
  const cats = new Map<string, number>();
  for (const g of semana) cats.set(g.categoria, (cats.get(g.categoria) ?? 0) + g.valor);
  const [topo] = [...cats].sort((a, b) => b[1] - a[1]);
  partes.push(`Onde mais gastou: ${topo[0]} (${dinheiro(topo[1])}).`);
  partes.push(`Média de ${dinheiro(Math.round(total / 7))} por dia.`);

  return { titulo: `Sua semana: ${dinheiro(total)} no dia a dia`, corpo: partes.join(' '), tela: 'comparar', tag: 'semanal' };
}

/** Dia 1: como o mês que passou fechou, comparado ao anterior. Null antes do primeiro mês registrado. */
export function avisoMensal(d: Dados, mesFechado: string): Aviso | null {
  if (mesFechado < d.config.mesInicial) return null;
  const m = calcularMes(d, mesFechado);
  const partes = [`Saíram ${dinheiro(m.saiu)}`];
  const anterior = somarMes(mesFechado, -1);
  if (anterior >= d.config.mesInicial) {
    const a = calcularMes(d, anterior);
    if (a.saiu) {
      const pct = Math.round(((m.saiu - a.saiu) / a.saiu) * 100);
      partes[0] += pct === 0 ? `, o mesmo que em ${nomeMes(anterior)}.` : `, ${Math.abs(pct)}% a ${pct > 0 ? 'mais' : 'menos'} que em ${nomeMes(anterior)}.`;
    }
  }
  if (!partes[0].endsWith('.')) partes[0] += '.';
  const [topo] = [...somarPorCategoria(m)].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (topo) partes.push(`Onde mais gastou: ${topo[0]} (${dinheiro(topo[1])}).`);
  const titulo = m.sobra >= 0
    ? `${Maiuscula(nomeMes(mesFechado))} fechou com ${dinheiro(m.sobra)} de sobra`
    : `${Maiuscula(nomeMes(mesFechado))} fechou ${dinheiro(-m.sobra)} no vermelho`;
  return { titulo, corpo: partes.join(' '), tela: 'comparar', tag: 'mensal' };
}

/** Dia sim, dia não: quanto cada cartão ou conta já soma no mês, o que vence logo e limites apertados. */
export function avisoCarteiras(d: Dados, data: string): Aviso {
  const mes = data.slice(0, 7), dia = +data.slice(8, 10);
  const cs = resumirCarteiras(d, calcularMes(d, mes)).filter((c) => c.ativa && c.total > 0).sort((a, b) => b.total - a.total);
  if (!cs.length) {
    return { titulo: 'Seus cartões e contas', corpo: `Nada lançado nos cartões e contas em ${nomeMes(mes)} até agora.`, tela: 'carteira', tag: 'carteiras' };
  }
  const total = somaValores(cs.map((c) => ({ valor: c.total })));
  const partes = [`${cs.slice(0, 4).map((c) => `${c.nome} ${dinheiro(c.total)}`).join(', ')}${cs.length > 4 ? ` e mais ${cs.length - 4}` : ''}.`];

  // Faturas que vencem nos próximos 3 dias (de hoje em diante, dentro do mês).
  const logo = cs.filter((c) => c.tipo === 'credito' && c.diaVencimento && c.diaVencimento >= dia && c.diaVencimento - dia <= 3)
    .map((c) => `${c.nome} ${c.diaVencimento === dia ? 'hoje' : c.diaVencimento! - dia === 1 ? 'amanhã' : `dia ${c.diaVencimento}`}`);
  if (logo.length) partes.push(`Fatura vence: ${logo.join(', ')}.`);

  // Limite usado a partir de 80%.
  const apertado = cs.filter((c) => c.limite && c.usado / c.limite >= 0.8)
    .map((c) => (c.usado > c.limite! ? `${c.nome} passou do limite` : `${c.nome} usa ${Math.round((c.usado / c.limite!) * 100)}% do limite`));
  if (apertado.length) partes.push(`${apertado.slice(0, 2).join('; ')}.`);

  return { titulo: `Cartões e contas em ${nomeMes(mes)}: ${dinheiro(total)}`, corpo: partes.join(' '), tela: 'carteira', tag: 'carteiras' };
}
