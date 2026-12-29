import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';

@Entity('inscricao_push')
export class InscricaoPush {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'text', unique: true }) endpoint: string;
  @Column({ type: 'varchar', length: 200 }) p256dh: string;
  @Column({ type: 'varchar', length: 100 }) auth: string;
  @Column({ type: 'varchar', length: 120, nullable: true }) aparelho: string | null;
  @Column({ name: 'criado_em', type: 'timestamptz', default: () => 'now()' }) criadoEm: Date;
}

@Entity('aviso_config')
export class AvisoConfig {
  @PrimaryColumn() id: number;
  @Column() diario: boolean;
  @Column() semanal: boolean;
  @Column() mensal: boolean;
  @Column() carteiras: boolean;
  @Column({ type: 'smallint' }) hora: number;
  @Column({ name: 'ultimo_diario', type: 'char', length: 10, nullable: true }) ultimoDiario: string | null;
  @Column({ name: 'ultimo_semanal', type: 'char', length: 10, nullable: true }) ultimoSemanal: string | null;
  @Column({ name: 'ultimo_mensal', type: 'char', length: 7, nullable: true }) ultimoMensal: string | null;
  @Column({ name: 'ultimo_carteiras', type: 'char', length: 10, nullable: true }) ultimoCarteiras: string | null;
}

export const ENTIDADES_AVISOS = [InscricaoPush, AvisoConfig];
