import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Aviso dos cartões e contas: dia sim, dia não, às 8h.
 * "ultimo_carteiras" guarda o dia do último envio; o próximo sai dois dias depois.
 */
export class AvisoCarteiras1767500000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
      ALTER TABLE aviso_config
        ADD COLUMN carteiras boolean NOT NULL DEFAULT true,
        ADD COLUMN ultimo_carteiras char(10);`);
  }
  async down(q: QueryRunner) {
    await q.query('ALTER TABLE aviso_config DROP COLUMN ultimo_carteiras, DROP COLUMN carteiras;');
  }
}
