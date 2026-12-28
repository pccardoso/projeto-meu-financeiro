import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { calcularMes, comparar, Dados, numeroNoMes, resumir, resumirCarteiras, somarMes, valorMeu } from './calculo';

const dados = (): Dados => ({
  config: { id: 1, mesInicial: '2027-01', guardado: 100000, guardadoMes: '2027-01', estimativaDiaADia: 20000 },
  salarios: [{ aPartirDe: '2027-01', valor: 300000 }, { aPartirDe: '2027-03', valor: 350000 }],
  fixas: [{ id: 1, nome: 'Luz', categoria: 'Casa', valor: 10000, inicio: '2027-01', fim: '2027-02', dia: null, carteiraId: null }],
  ajustes: [{ id: 1, fixaId: 1, mes: '2027-02', valor: 12000 }],
  parceladas: [{ id: 1, nome: 'TV', loja: null, categoria: 'Casa', mesRef: '2027-01', parcela: 2, total: 3, valorFatura: 6635, minhaParte: 50, dia: null, carteiraId: 1 }],
  gastos: [{ id: 1, mes: '2027-01', data: null, descricao: 'Pizza', categoria: 'Fastfood', valor: 30000, carteiraId: 1 }], extras: [],
  carteiras: [{ id: 1, nome: 'Cartão', tipo: 'credito', cor: '#3263f5', diaVencimento: 10, diaFechamento: 3, limite: 100000, ativa: true }],
  limites: [{ categoria: 'Fastfood', valor: 25000 }],
  metas: [{ id: 1, nome: 'Viagem', alvo: 120000, guardado: 20000, prazo: '2027-04', cor: '#3263f5' }],
});

test('vira o ano', () => { assert.equal(somarMes('2027-12', 1), '2028-01'); assert.equal(somarMes('2027-01', -1), '2026-12'); });
test('parcela aparece só enquanto existe', () => {
  const p = dados().parceladas[0];
  assert.deepEqual(['2026-12', '2027-01', '2027-02', '2027-03'].map((m) => numeroNoMes(p, m)), [null, 2, 3, null]);
  assert.equal(valorMeu(p), 3318);
});
test('ajuste, fim da conta fixa e aumento de salário', () => {
  const d = dados();
  assert.equal(calcularMes(d, '2027-01').totais.fixas, 10000);
  assert.equal(calcularMes(d, '2027-02').totais.fixas, 12000);
  assert.equal(calcularMes(d, '2027-03').totais.fixas, 0);
  assert.equal(calcularMes(d, '2027-03').entrou, 350000);
});
test('projeção usa a maior entre gasto lançado e estimativa', () => {
  const r = resumir(dados(), '2027-01', '2027-01', 2);
  assert.equal(r.projecao[0].guardado, 100000 + 300000 - 10000 - 3318 - 30000);
  assert.equal(r.projecao[1].sobra, 300000 - 12000 - 3318 - 20000);
  assert.deepEqual(resumir(dados(), '2027-02', '2027-01', 1).projecao[0], r.projecao[1]);
});
// Só roda onde existe a cópia real dos dados (ela não vai para o Git).
test('dados iniciais batem com a planilha', { skip: !existsSync('seed/dados.json') && 'sem seed/dados.json' }, () => {
  const d: Dados = JSON.parse(readFileSync('seed/dados.json', 'utf8'));
  const saiu = Array.from({ length: 7 }, (_, i) => calcularMes(d, somarMes('2027-01', i)).saiu);
  assert.deepEqual(saiu, [401454, 266456, 179196, 168412, 154333, 129874, 99874]);
  assert.equal(resumir(d, '2027-01', '2026-12').projecao[6].guardado, 1271313);
});
test('dados de exemplo carregam', () => {
  const d: Dados = JSON.parse(readFileSync('seed/dados.exemplo.json', 'utf8'));
  assert.ok(calcularMes(d, '2027-01').saiu > 0);
});
test('cartão: total do mês e limite comprometido', () => {
  const d = dados();
  const [c] = resumirCarteiras(d, calcularMes(d, '2027-01'));
  assert.equal(c.total, 30000 + 3318);
  assert.equal(c.faltaParcelas, 3318 * 2);
  assert.equal(c.usado, 3318 * 2 + 30000);
});
test('comparação com o mês anterior, limites e metas', () => {
  const r = resumir(dados(), '2027-02', '2027-01', 1);
  assert.equal(r.anterior?.saiu, 10000 + 3318 + 30000);
  assert.equal(resumir(dados(), '2027-01', '2027-01', 1).anterior, null);
  assert.deepEqual(r.limites[0], { categoria: 'Fastfood', valor: 25000, gasto: 0 });
  assert.equal(r.metas[0].porMes, 25000); // faltam 1.000,00 em 4 meses (jan a abr)
});

test('comparativo: meses em ordem, geral soma tudo até o mês', () => {
  const d = dados();
  const c = comparar(d, '2027-03', 2);
  assert.deepEqual(c.meses.map((m) => m.mes), ['2027-02', '2027-03']);
  assert.equal(c.geral.meses, 3);
  const soma = ['2027-01', '2027-02', '2027-03'].reduce((t, m) => t + calcularMes(d, m).saiu, 0);
  assert.equal(c.geral.total, soma);
  assert.equal(c.geral.categorias.reduce((t, x) => t + x.valor, 0), soma);
  assert.ok(c.geral.categorias.every((x, i, l) => i === 0 || l[i - 1].valor >= x.valor));
});
