export type Tipo = 'gasto' | 'parcelada' | 'fixa' | 'extra';
export interface Gasto { id: number; mes: string; data: string | null; descricao: string; categoria: string; valor: number; carteiraId: number | null }
export interface Extra { id: number; mes: string; descricao: string; valor: number }
export interface Fixa { id: number; nome: string; categoria: string; valor: number; valorNormal: number; ajustada: boolean; inicio: string; dia: number | null; carteiraId: number | null }
export interface Parcelada {
  id: number; nome: string; loja: string | null; categoria: string; mesRef: string; parcela: number; total: number;
  valorFatura: number; minhaParte: number; numero: number; valor: number; falta: number; dia: number | null; carteiraId: number | null;
}
export interface Config { guardado: number; guardadoMes: string; estimativaDiaADia: number }
export interface Resumo {
  mes: string; mesInicial: string; salario: number; entrou: number; saiu: number; sobra: number; faltaEmParcelas: number;
  extras: Extra[]; fixas: Fixa[]; parceladas: Parcelada[]; gastos: Gasto[];
  totais: { fixas: number; parceladas: number; gastos: number };
  categorias: { nome: string; valor: number }[];
  projecao: { mes: string; parceladas: number; sobra: number; guardado: number }[];
  anterior: { mes: string; saiu: number; entrou: number; sobra: number; totais: { fixas: number; parceladas: number; gastos: number }; categorias: { nome: string; valor: number }[] } | null;
  carteiras: CarteiraResumo[];
  limites: { categoria: string; valor: number; gasto: number }[];
  metas: MetaResumo[];
}
export type TipoCarteira = 'credito' | 'debito' | 'emprestimo' | 'consignado' | 'fiado' | 'dinheiro' | 'outro';
export interface Carteira {
  id: number; nome: string; tipo: TipoCarteira; cor: string;
  diaVencimento: number | null; diaFechamento: number | null; limite: number | null; ativa: boolean;
}
export interface CarteiraResumo extends Carteira { total: number; gastos: number; fixas: number; parcelas: number; faltaParcelas: number; itens: number; usado: number }
export interface Meta { id: number; nome: string; alvo: number; guardado: number; prazo: string | null; cor: string }
export interface MetaResumo extends Meta { falta: number; meses: number | null; porMes: number | null }
export type Edicao =
  | { tipo: 'gasto'; item?: Gasto; data?: string } | { tipo: 'extra'; item?: Extra }
  | { tipo: 'fixa'; item?: Fixa } | { tipo: 'parcelada'; item?: Parcelada };

export interface Usuario { nome: string; email: string; foto: string | null }

export interface MesComparado {
  mes: string; saiu: number; entrou: number; sobra: number;
  totais: { fixas: number; parceladas: number; gastos: number };
  categorias: { nome: string; valor: number }[];
}
export interface Comparativo {
  mes: string;
  /** Até 6 meses, do mais antigo ao `mes`. */
  meses: MesComparado[];
  geral: { de: string; ate: string; meses: number; total: number; mediaMensal: number; categorias: { nome: string; valor: number; media: number; meses: number }[] };
}

export interface EstadoAvisos { disponivel: boolean; chave: string | null; diario: boolean; semanal: boolean; mensal: boolean; carteiras: boolean; hora: number; horaCarteiras: number; aparelhos: number }
export interface AvisoMontado { titulo: string; corpo: string; tela: string; tag: string }
