import { IsBoolean, IsHexColor, IsIn, IsInt, IsISO8601, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, Validate, ValidationArguments, ValidatorConstraint, ValidatorConstraintInterface } from 'class-validator';
import { Transform } from 'class-transformer';

const MES = /^20\d{2}-(0[1-9]|1[0-2])$/;
const LIMITE = 100_000_000; // R$ 1 milhão
const PARCELAS = { message: 'Confira o número da parcela e o total (de 1 a 420).' };
const PARTE = { message: 'Sua parte precisa ser um número de 1 a 100.' };
const DIA = { message: 'O dia do vencimento precisa ser de 1 a 31.' };
const Aparar = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const Mes = () => Matches(MES, { message: 'Mês inválido. Use AAAA-MM.' });

@ValidatorConstraint({ name: 'parcelaCabeNoTotal' })
class ParcelaCabeNoTotal implements ValidatorConstraintInterface {
  validate(parcela: number, a: ValidationArguments) { return parcela <= (a.object as ParceladaDto).total; }
  defaultMessage() { return 'O número da parcela não pode passar do total.'; }
}
@ValidatorConstraint({ name: 'dataNoMes' })
class DataNoMes implements ValidatorConstraintInterface {
  validate(data: string, a: ValidationArguments) { return String(data).startsWith((a.object as GastoDto).mes); }
  defaultMessage() { return 'A data precisa ser do mesmo mês do gasto.'; }
}

export class MesParam { @Mes() mes: string; }
export class FixaMesParam { @Transform(({ value }) => +value) @IsInt() id: number; @Mes() mes: string; }
export class ValorDto { @IsInt() @Min(0) @Max(LIMITE, { message: 'O valor passou do limite de R$ 1 milhão.' }) valor: number; }

export class GastoDto {
  @Mes() mes: string;
  @IsOptional() @IsISO8601({ strict: true }) @MaxLength(10) @Validate(DataNoMes) data?: string | null;
  @Aparar() @IsString() @IsNotEmpty({ message: 'Diga o que foi o gasto.' }) @MaxLength(80) descricao: string;
  @Aparar() @IsString() @IsNotEmpty() @MaxLength(40) categoria: string;
  @IsInt() @Min(1, { message: 'O valor precisa ser maior que zero.' }) @Max(LIMITE, { message: 'O valor passou do limite de R$ 1 milhão.' }) valor: number;
  @IsOptional() @IsInt() @Min(1) carteiraId?: number | null;
}
export class ExtraDto {
  @Mes() mes: string;
  @Aparar() @IsString() @IsNotEmpty({ message: 'Diga de onde veio o dinheiro.' }) @MaxLength(80) descricao: string;
  @IsInt() @Min(1, { message: 'O valor precisa ser maior que zero.' }) @Max(LIMITE, { message: 'O valor passou do limite de R$ 1 milhão.' }) valor: number;
}
export class FixaDto {
  @Aparar() @IsString() @IsNotEmpty({ message: 'Dê um nome para a conta.' }) @MaxLength(80) nome: string;
  @Aparar() @IsString() @IsNotEmpty() @MaxLength(40) categoria: string;
  @IsInt() @Min(1, { message: 'O valor precisa ser maior que zero.' }) @Max(LIMITE, { message: 'O valor passou do limite de R$ 1 milhão.' }) valor: number;
  /** Ao criar: primeiro mês. Ao editar: mês a partir do qual o novo valor vale. */
  @Mes() aPartirDe: string;
  @IsOptional() @IsInt(DIA) @Min(1, DIA) @Max(31, DIA) dia?: number | null;
  @IsOptional() @IsInt() @Min(1) carteiraId?: number | null;
}
export class ParceladaDto {
  @Aparar() @IsString() @IsNotEmpty({ message: 'Dê um nome para a compra.' }) @MaxLength(80) nome: string;
  @IsOptional() @Aparar() @IsString() @MaxLength(80) loja?: string | null;
  @Aparar() @IsString() @IsNotEmpty() @MaxLength(40) categoria: string;
  @Mes() mesRef: string;
  @IsInt(PARCELAS) @Min(1, PARCELAS) @Max(420, PARCELAS) @Validate(ParcelaCabeNoTotal) parcela: number;
  @IsInt(PARCELAS) @Min(1, PARCELAS) @Max(420, PARCELAS) total: number;
  @IsInt() @Min(1, { message: 'O valor precisa ser maior que zero.' }) @Max(LIMITE, { message: 'O valor passou do limite de R$ 1 milhão.' }) valorFatura: number;
  @IsInt(PARTE) @Min(1, PARTE) @Max(100, PARTE) minhaParte: number;
  @IsOptional() @IsInt(DIA) @Min(1, DIA) @Max(31, DIA) dia?: number | null;
  @IsOptional() @IsInt() @Min(1) carteiraId?: number | null;
}
export class ConfigDto {
  @IsInt() @Min(0) @Max(LIMITE, { message: 'O valor passou do limite de R$ 1 milhão.' }) salario: number;
  @Mes() salarioAPartirDe: string;
  @IsInt() @Min(0) @Max(LIMITE, { message: 'O valor passou do limite de R$ 1 milhão.' }) guardado: number;
  @Mes() guardadoMes: string;
  @IsInt() @Min(0) @Max(LIMITE, { message: 'O valor passou do limite de R$ 1 milhão.' }) estimativaDiaADia: number;
}

const TIPOS_CARTEIRA = ['credito', 'debito', 'emprestimo', 'consignado', 'fiado', 'dinheiro', 'outro'];
const COR = { message: 'Cor inválida.' };
export class CarteiraDto {
  @Aparar() @IsString() @IsNotEmpty({ message: 'Dê um nome para o cartão ou conta.' }) @MaxLength(60) nome: string;
  @IsIn(TIPOS_CARTEIRA, { message: 'Escolha o tipo.' }) tipo: string;
  @IsHexColor(COR) cor: string;
  @IsOptional() @IsInt(DIA) @Min(1, DIA) @Max(31, DIA) diaVencimento?: number | null;
  @IsOptional() @IsInt(DIA) @Min(1, DIA) @Max(31, DIA) diaFechamento?: number | null;
  @IsOptional() @IsInt() @Min(0) @Max(LIMITE, { message: 'O limite passou de R$ 1 milhão.' }) limite?: number | null;
  @IsBoolean() ativa: boolean;
}
export class LimiteParam { @Aparar() @IsString() @IsNotEmpty() @MaxLength(40) categoria: string; }
export class MetaDto {
  @Aparar() @IsString() @IsNotEmpty({ message: 'Dê um nome para a meta.' }) @MaxLength(60) nome: string;
  @IsInt() @Min(1, { message: 'O valor da meta precisa ser maior que zero.' }) @Max(LIMITE, { message: 'O valor passou do limite de R$ 1 milhão.' }) alvo: number;
  @IsInt() @Min(0) @Max(LIMITE, { message: 'O valor passou do limite de R$ 1 milhão.' }) guardado: number;
  @IsOptional() @Mes() prazo?: string | null;
  @IsHexColor(COR) cor: string;
}
