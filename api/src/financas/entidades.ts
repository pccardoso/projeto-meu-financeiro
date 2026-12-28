import { Column, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn, Unique } from 'typeorm';

// Dinheiro sempre em centavos (inteiro). Mês sempre no formato AAAA-MM.

@Entity('config')
export class Config {
  @PrimaryColumn() id: number;
  @Column({ name: 'mes_inicial' }) mesInicial: string;
  /** Quanto havia guardado no começo de `guardadoMes`. */
  @Column() guardado: number;
  @Column({ name: 'guardado_mes' }) guardadoMes: string;
  /** Estimativa de dia a dia, usada só na projeção. */
  @Column({ name: 'estimativa_dia_a_dia' }) estimativaDiaADia: number;
}

@Entity('salario')
export class Salario {
  @PrimaryColumn({ name: 'a_partir_de' }) aPartirDe: string;
  @Column() valor: number;
}

@Entity('fixa')
export class Fixa {
  @PrimaryGeneratedColumn() id: number;
  @Column() nome: string;
  @Column() categoria: string;
  @Column() valor: number;
  @Column() inicio: string;
  @Column({ type: 'varchar', nullable: true }) fim: string | null;
  /** Dia do vencimento no mês (1 a 31), opcional. */
  @Column({ type: 'smallint', nullable: true }) dia: number | null;
  @Column({ name: 'carteira_id', type: 'int', nullable: true }) carteiraId: number | null;
}

/** Valor diferente de uma conta fixa em um único mês. */
@Entity('fixa_ajuste')
@Unique(['fixaId', 'mes'])
export class FixaAjuste {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'fixa_id' }) fixaId: number;
  @Column() mes: string;
  @Column() valor: number;
}

@Entity('parcelada')
export class Parcelada {
  @PrimaryGeneratedColumn() id: number;
  @Column() nome: string;
  @Column({ type: 'varchar', nullable: true }) loja: string | null;
  @Column() categoria: string;
  /** Mês em que cai a parcela de número `parcela`. */
  @Column({ name: 'mes_ref' }) mesRef: string;
  @Column() parcela: number;
  @Column() total: number;
  @Column({ name: 'valor_fatura' }) valorFatura: number;
  /** Percentual que é seu (1 a 100). */
  @Column({ name: 'minha_parte' }) minhaParte: number;
  /** Dia em que a parcela é paga (vencimento da fatura), opcional. */
  @Column({ type: 'smallint', nullable: true }) dia: number | null;
  @Column({ name: 'carteira_id', type: 'int', nullable: true }) carteiraId: number | null;
}

@Entity('gasto')
export class Gasto {
  @PrimaryGeneratedColumn() id: number;
  @Index() @Column() mes: string;
  @Column({ type: 'date', nullable: true }) data: string | null;
  @Column() descricao: string;
  @Column() categoria: string;
  @Column() valor: number;
  @Column({ name: 'carteira_id', type: 'int', nullable: true }) carteiraId: number | null;
}

@Entity('extra')
export class Extra {
  @PrimaryGeneratedColumn() id: number;
  @Index() @Column() mes: string;
  @Column() descricao: string;
  @Column() valor: number;
}

export type TipoCarteira = 'credito' | 'debito' | 'emprestimo' | 'consignado' | 'fiado' | 'dinheiro' | 'outro';

/** Cartão, conta ou outra forma de pagamento. */
@Entity('carteira')
export class Carteira {
  @PrimaryGeneratedColumn() id: number;
  @Column() nome: string;
  @Column({ type: 'varchar' }) tipo: TipoCarteira;
  @Column() cor: string;
  @Column({ name: 'dia_vencimento', type: 'smallint', nullable: true }) diaVencimento: number | null;
  @Column({ name: 'dia_fechamento', type: 'smallint', nullable: true }) diaFechamento: number | null;
  /** Limite do cartão, em centavos. */
  @Column({ type: 'int', nullable: true }) limite: number | null;
  @Column() ativa: boolean;
}

/** Teto mensal de gasto por categoria. */
@Entity('limite')
export class Limite {
  @PrimaryColumn() categoria: string;
  @Column() valor: number;
}

/** Meta de economia (caixinha). */
@Entity('meta')
export class Meta {
  @PrimaryGeneratedColumn() id: number;
  @Column() nome: string;
  @Column() alvo: number;
  @Column() guardado: number;
  @Column({ type: 'varchar', nullable: true }) prazo: string | null;
  @Column() cor: string;
}

@Entity('usuario')
export class Usuario {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 80 }) nome: string;
  @Column({ type: 'varchar', length: 160 }) email: string;
  @Column({ type: 'text', select: true }) senha: string;
  @Column({ type: 'text', nullable: true }) foto: string | null;
  @Column({ type: 'int', default: 1 }) sessao: number;
}

export const ENTIDADES = [Config, Salario, Fixa, FixaAjuste, Parcelada, Gasto, Extra, Carteira, Limite, Meta, Usuario];
