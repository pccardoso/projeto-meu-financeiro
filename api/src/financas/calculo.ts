import type { Carteira, Config, Extra, Fixa, FixaAjuste, Gasto, Limite, Meta, Parcelada, Salario } from './entidades';

export interface Dados {
  config: Config; salarios: Salario[]; fixas: Fixa[]; ajustes: FixaAjuste[];
  parceladas: Parcelada[]; gastos: Gasto[]; extras: Extra[];
  /** Opcionais para aceitar cópias antigas, de antes de existirem. */
  carteiras?: Carteira[]; limites?: Limite[]; metas?: Meta[];
}

export const indice = (mes: string) => +mes.slice(0, 4) * 12 + +mes.slice(5, 7) - 1;
export const somarMes = (mes: string, n: number) => {
  const i = indice(mes) + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
};
const soma = (l: { valor: number }[]) => l.reduce((t, x) => t + x.valor, 0);

export const valorMeu = (p: Pick<Parcelada, 'valorFatura' | 'minhaParte'>) => Math.round((p.valorFatura * p.minhaParte) / 100);

/** Número da parcela que cai no mês, ou null se ainda não começou ou já acabou. */
export function numeroNoMes(p: Pick<Parcelada, 'mesRef' | 'parcela' | 'total'>, mes: string) {
  const passou = indice(mes) - indice(p.mesRef);
  return passou >= 0 && p.parcela + passou <= p.total ? p.parcela + passou : null;
}

export function salarioNoMes(salarios: Salario[], mes: string) {
  return salarios.filter((s) => s.aPartirDe <= mes).sort((a, b) => b.aPartirDe.localeCompare(a.aPartirDe))[0]?.valor ?? 0;
}

export function calcularMes(d: Dados, mes: string) {
  const fixas = d.fixas
    .filter((f) => f.inicio <= mes && (!f.fim || f.fim >= mes))
    .map((f) => {
      const ajuste = d.ajustes.find((a) => a.fixaId === f.id && a.mes === mes);
      return { ...f, valor: ajuste?.valor ?? f.valor, valorNormal: f.valor, ajustada: !!ajuste };
    })
    .sort((a, b) => b.valor - a.valor);
  const parceladas = d.parceladas
    .flatMap((p) => {
      const numero = numeroNoMes(p, mes);
      return numero === null ? [] : [{ ...p, numero, valor: valorMeu(p), falta: valorMeu(p) * (p.total - numero + 1) }];
    })
    .sort((a, b) => b.valor - a.valor);
  const gastos = d.gastos.filter((g) => g.mes === mes).sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || b.id - a.id);
  const extras = d.extras.filter((e) => e.mes === mes);
  const salario = salarioNoMes(d.salarios, mes);
  const totais = { fixas: soma(fixas), parceladas: soma(parceladas), gastos: soma(gastos) };
  const saiu = totais.fixas + totais.parceladas + totais.gastos;
  const entrou = salario + soma(extras);
  return { mes, salario, extras, entrou, fixas, parceladas, gastos, totais, saiu, sobra: entrou - saiu };
}

export function somarPorCategoria(m: ReturnType<typeof calcularMes>) {
  const porCategoria = new Map<string, number>();
  for (const i of [...m.fixas, ...m.parceladas, ...m.gastos])
    porCategoria.set(i.categoria, (porCategoria.get(i.categoria) ?? 0) + i.valor);
  return porCategoria;
}

/** Quanto cada cartão ou conta movimenta no mês e quanto do limite está comprometido. */
export function resumirCarteiras(d: Dados, m: ReturnType<typeof calcularMes>) {
  return (d.carteiras ?? []).map((c) => {
    const de = <T extends { carteiraId?: number | null }>(l: T[]) => l.filter((i) => i.carteiraId === c.id);
    const gastos = soma(de(m.gastos)), fixas = soma(de(m.fixas)), parcelas = de(m.parceladas);
    const totalParcelas = soma(parcelas);
    const faltaParcelas = parcelas.reduce((t, p) => t + p.falta, 0);
    const itens = de(m.gastos).length + de(m.fixas).length + parcelas.length;
    // Do limite, fica preso o que ainda falta pagar das parcelas e o que já entrou neste mês.
    const usado = faltaParcelas + gastos + fixas;
    return { ...c, total: gastos + fixas + totalParcelas, gastos, fixas, parcelas: totalParcelas, faltaParcelas, itens, usado };
  }).filter((c) => c.ativa || c.itens > 0);
}

export function resumir(d: Dados, mes: string, mesAtual: string, mesesProjecao = 7) {
  const atual = calcularMes(d, mes);
  const porCategoria = somarPorCategoria(atual);
  const mesAnterior = somarMes(mes, -1);
  const antes = mesAnterior >= d.config.mesInicial ? calcularMes(d, mesAnterior) : null;

  // Meses fechados usam o gasto real. O atual e os futuros usam pelo menos a estimativa de dia a dia.
  const fim = indice(mes) + mesesProjecao;
  let guardado = d.config.guardado;
  const projecao: { mes: string; parceladas: number; sobra: number; guardado: number }[] = [];
  const inicio = d.config.guardadoMes < mes ? d.config.guardadoMes : mes;
  for (let m = inicio; indice(m) < fim; m = somarMes(m, 1)) {
    const r = calcularMes(d, m);
    const falta = m >= mesAtual ? Math.max(0, d.config.estimativaDiaADia - r.totais.gastos) : 0;
    const sobra = r.sobra - falta;
    if (m >= d.config.guardadoMes) guardado += sobra;
    if (m >= mes && m >= d.config.guardadoMes) projecao.push({ mes: m, parceladas: r.totais.parceladas, sobra, guardado });
  }
  return {
    ...atual, mesInicial: d.config.mesInicial,
    categorias: [...porCategoria].map(([nome, valor]) => ({ nome, valor })).filter((c) => c.valor > 0).sort((a, b) => b.valor - a.valor),
    faltaEmParcelas: atual.parceladas.reduce((t, p) => t + p.falta, 0),
    projecao,
    anterior: antes && {
      mes: antes.mes, saiu: antes.saiu, entrou: antes.entrou, sobra: antes.sobra, totais: antes.totais,
      categorias: [...somarPorCategoria(antes)].map(([nome, valor]) => ({ nome, valor })),
    },
    carteiras: resumirCarteiras(d, atual),
    limites: (d.limites ?? []).map((l) => ({ ...l, gasto: porCategoria.get(l.categoria) ?? 0 })).sort((a, b) => b.gasto / b.valor - a.gasto / a.valor),
    metas: (d.metas ?? []).map((m) => {
      const falta = Math.max(0, m.alvo - m.guardado);
      const meses = m.prazo ? Math.max(1, indice(m.prazo) - indice(mesAtual) + 1) : null;
      return { ...m, falta, meses, porMes: meses ? Math.ceil(falta / meses) : null };
    }),
  };
}

/**
 * Comparativo: os últimos meses até `mes` (para o gráfico e o mês a mês)
 * e o total por categoria somando todos os meses desde o início até `mes` (o "no geral").
 */
export function comparar(d: Dados, mes: string, quantos = 6) {
  const inicio = d.config.mesInicial;
  const meses: { mes: string; saiu: number; entrou: number; sobra: number; totais: { fixas: number; parceladas: number; gastos: number }; categorias: { nome: string; valor: number }[] }[] = [];
  const geral = new Map<string, number>(), presenca = new Map<string, number>();
  let total = 0, contados = 0;
  for (let m = inicio; m <= mes; m = somarMes(m, 1)) {
    const r = calcularMes(d, m);
    const cats = somarPorCategoria(r);
    for (const [nome, valor] of cats) if (valor > 0) { geral.set(nome, (geral.get(nome) ?? 0) + valor); presenca.set(nome, (presenca.get(nome) ?? 0) + 1); }
    total += r.saiu; contados++;
    if (indice(mes) - indice(m) < quantos)
      meses.push({
        mes: m, saiu: r.saiu, entrou: r.entrou, sobra: r.sobra, totais: r.totais,
        categorias: [...cats].map(([nome, valor]) => ({ nome, valor })).filter((c) => c.valor > 0).sort((a, b) => b.valor - a.valor),
      });
  }
  const n = Math.max(1, contados);
  return {
    mes, meses,
    geral: {
      de: inicio, ate: mes, meses: contados, total, mediaMensal: Math.round(total / n),
      categorias: [...geral].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
        .map(([nome, valor]) => ({ nome, valor, media: Math.round(valor / n), meses: presenca.get(nome) ?? 0 })),
    },
  };
}
