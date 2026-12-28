const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const curto = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const dinheiro = (c: number) => real.format(c / 100);
export const dinheiroCurto = (c: number) => curto.format(c / 100);
const data = (mes: string) => new Date(+mes.slice(0, 4), +mes.slice(5, 7) - 1, 1);
export const nomeMes = (mes: string) => data(mes).toLocaleDateString('pt-BR', { month: 'long' });
export const mesCurto = (mes: string) => nomeMes(mes).slice(0, 3);
export const mesAno = (mes: string) => `${nomeMes(mes)} de ${mes.slice(0, 4)}`;
export function somarMes(mes: string, n: number) {
  const i = +mes.slice(0, 4) * 12 + +mes.slice(5, 7) - 1 + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
}
export function hoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const CATEGORIAS = ['Supermercado', 'Fastfood', 'Transporte', 'Moradia', 'Educação', 'Farmácia', 'Casa', 'Vestuário', 'Eletrônicos',
  'Comunicação', 'Assinaturas', 'Escritório', 'Empréstimo', 'Presentes e Natal', 'Taxas do cartão', 'Lazer', 'Não identificado'];

export const TIPOS_CARTEIRA = [
  { id: 'credito', nome: 'Cartão de crédito' }, { id: 'debito', nome: 'Conta / débito / Pix' }, { id: 'emprestimo', nome: 'Empréstimo' },
  { id: 'consignado', nome: 'Consignado' }, { id: 'fiado', nome: 'Fiado' }, { id: 'dinheiro', nome: 'Dinheiro' }, { id: 'outro', nome: 'Outro' },
] as const;
export const nomeTipoCarteira = (t: string) => TIPOS_CARTEIRA.find((x) => x.id === t)?.nome ?? 'Outro';
/** Cores para cartões e metas. */
export const CORES = ['#3263f5', '#8b6cf6', '#e0559b', '#f07a3a', '#f0a033', '#14a8cf', '#1f9bb5', '#5b5fd6', '#0f172a', '#64748b'];
/** Diferença percentual, arredondada. null quando não dá para comparar. */
export const variacao = (agora: number, antes: number) => (antes > 0 ? Math.round(((agora - antes) / antes) * 100) : null);
