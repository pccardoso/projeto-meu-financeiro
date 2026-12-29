import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Dados } from '../financas/calculo';
import { carteirasAgora, endpointPermitido } from './avisos';
import { agoraNoFuso, avisoCarteiras, avisoDiario, avisoMensal, avisoSemanal, diasEntre, somarDias } from './mensagens';

const g = (id: number, data: string, valor: number, categoria = 'Fastfood', descricao = '') =>
  ({ id, mes: data.slice(0, 7), data, descricao, categoria, valor, carteiraId: null });
const dados = (): Dados => ({
  config: { id: 1, mesInicial: '2027-01', guardado: 0, guardadoMes: '2027-01', estimativaDiaADia: 0 },
  salarios: [{ aPartirDe: '2027-01', valor: 300000 }],
  fixas: [{ id: 1, nome: 'Internet', categoria: 'Comunicação', valor: 9990, inicio: '2027-01', fim: null, dia: 15, carteiraId: null }],
  ajustes: [], extras: [],
  parceladas: [],
  gastos: [
    g(1, '2027-02-14', 4000, 'Fastfood', 'Lanche'), g(2, '2027-02-14', 12000, 'Supermercado', 'Mercado'),
    g(3, '2027-02-10', 5000), g(4, '2027-02-03', 30000, 'Supermercado'), g(5, '2027-01-20', 50000, 'Lazer'),
  ],
  carteiras: [{ id: 1, nome: 'Itaú', tipo: 'credito', cor: '#000', diaVencimento: 15, diaFechamento: 8, limite: null, ativa: true }],
  limites: [{ categoria: 'Supermercado', valor: 40000 }],
  metas: [],
});

test('data e hora no fuso, inclusive virando o dia', () => {
  const a = agoraNoFuso('America/Fortaleza', new Date('2027-02-15T02:30:00Z')); // 23:30 do dia 14 em Fortaleza
  assert.deepEqual(a, { data: '2027-02-14', mes: '2027-02', dia: 14, hora: 23, domingo: true });
  assert.equal(somarDias('2027-02-28', 1), '2027-03-01');
  assert.equal(somarDias('2027-03-01', -1), '2027-02-28');
});

test('aviso diário: total do dia, maior gasto, o que vence amanhã e limite estourado', () => {
  const a = avisoDiario(dados(), '2027-02-14');
  assert.equal(a.titulo, 'Hoje: R$ 160,00 em 2 gastos');
  assert.match(a.corpo, /O maior foi Mercado \(R\$ 120,00\)/);
  assert.match(a.corpo, /No mês, o dia a dia soma R\$ 510,00/);
  assert.match(a.corpo, /Amanhã vence: Internet \(R\$ 99,90\), fatura do Itaú/);
  assert.match(a.corpo, /Passou do limite: Supermercado/);
});

test('aviso diário sem gastos lembra de anotar', () => {
  const a = avisoDiario(dados(), '2027-02-20');
  assert.equal(a.titulo, 'Nenhum gasto anotado hoje');
  assert.match(a.corpo, /Anote agora/);
});

test('aviso semanal compara com a semana anterior', () => {
  // Semana de 08 a 14/02: 50 + 40 + 120 = 210. Semana anterior (01 a 07/02): 300.
  const a = avisoSemanal(dados(), '2027-02-14');
  assert.equal(a.titulo, 'Sua semana: R$ 210,00 no dia a dia');
  assert.match(a.corpo, /R\$ 90,00 a menos que a semana passada/);
  assert.match(a.corpo, /Onde mais gastou: Supermercado \(R\$ 120,00\)/);
});

test('aviso mensal: fechamento e comparação; nada antes do primeiro mês', () => {
  const a = avisoMensal(dados(), '2027-02')!;
  // Fevereiro: 9990 + 51000 = 60990. Janeiro: 9990 + 50000 = 59990.
  assert.equal(a.titulo, 'Fevereiro fechou com R$ 2.390,10 de sobra');
  assert.match(a.corpo, /Saíram R\$ 609,90, 2% a mais que em janeiro\./);
  assert.equal(avisoMensal(dados(), '2026-12'), null);
});

test('só aceita endereços dos serviços de push conhecidos', () => {
  assert.ok(endpointPermitido('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(endpointPermitido('https://web.push.apple.com/QGx'));
  assert.ok(endpointPermitido('https://updates.push.services.mozilla.com/wpush/v2/x'));
  assert.ok(!endpointPermitido('http://fcm.googleapis.com/x'));
  assert.ok(!endpointPermitido('https://169.254.169.254/latest'));
  assert.ok(!endpointPermitido('https://evil.com/fcm.googleapis.com'));
  assert.ok(!endpointPermitido('https://fcm.googleapis.com.evil.com/x'));
});

test('aviso das carteiras: total do mês por cartão, fatura perto de vencer e limite apertado', () => {
  const d = dados();
  d.gastos = d.gastos.map((x) => (x.mes === '2027-02' ? { ...x, carteiraId: 1 } : x)); // 510,00 no Itaú
  d.fixas[0].carteiraId = 1; // + 99,90
  d.carteiras![0].limite = 70000; // 609,90 de 700,00 = 87%
  d.carteiras!.push({ id: 2, nome: 'Nubank', tipo: 'credito', cor: '#000', diaVencimento: 20, diaFechamento: 13, limite: null, ativa: true });
  const a = avisoCarteiras(d, '2027-02-14');
  assert.equal(a.titulo, 'Cartões e contas em fevereiro: R$ 609,90');
  assert.match(a.corpo, /^Itaú R\$ 609,90\./);
  assert.match(a.corpo, /Fatura vence: Itaú amanhã\./);
  assert.match(a.corpo, /Itaú usa 87% do limite\./);
  assert.doesNotMatch(a.corpo, /Nubank/); // sem nada lançado no mês
  assert.equal(a.tela, 'carteira');
});

test('aviso das carteiras sem lançamentos no mês', () => {
  const a = avisoCarteiras(dados(), '2027-02-14');
  assert.equal(a.titulo, 'Seus cartões e contas');
  assert.match(a.corpo, /Nada lançado/);
});

test('aviso das carteiras: dia sim, dia não, só de manhã', () => {
  assert.equal(carteirasAgora(null, '2027-02-14', 8), true);
  assert.equal(carteirasAgora(null, '2027-02-14', 7), false);
  assert.equal(carteirasAgora(null, '2027-02-14', 15), false);
  assert.equal(carteirasAgora('2027-02-14', '2027-02-15', 8), false);
  assert.equal(carteirasAgora('2027-02-14', '2027-02-16', 8), true);
  assert.equal(carteirasAgora('2027-02-27', '2027-03-01', 9), true); // atravessa o fim do mês
  assert.equal(diasEntre('2027-02-27', '2027-03-01'), 2);
});
