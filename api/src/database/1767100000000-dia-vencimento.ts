import { MigrationInterface, QueryRunner } from 'typeorm';

/** Dia do mês em que a conta fixa vence ou a fatura da parcela é paga. Opcional. */
export class DiaVencimento1767100000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
      ALTER TABLE fixa ADD COLUMN dia smallint CHECK (dia BETWEEN 1 AND 31);
      ALTER TABLE parcelada ADD COLUMN dia smallint CHECK (dia BETWEEN 1 AND 31);`);
  }
  async down(q: QueryRunner) {
    await q.query('ALTER TABLE parcelada DROP COLUMN dia; ALTER TABLE fixa DROP COLUMN dia;');
  }
}
