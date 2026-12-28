import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Avisos no celular (Web Push).
 * inscricao_push: um registro por aparelho que aceitou receber avisos.
 * aviso_config: quais avisos mandar e em que hora; "ultimo_*" evita mandar duas vezes no mesmo dia/semana/mês.
 */
export class Avisos1767400000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
      CREATE TABLE inscricao_push (
        id serial PRIMARY KEY,
        endpoint text NOT NULL UNIQUE,
        p256dh varchar(200) NOT NULL,
        auth varchar(100) NOT NULL,
        aparelho varchar(120),
        criado_em timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE aviso_config (
        id int PRIMARY KEY CHECK (id = 1),
        diario boolean NOT NULL DEFAULT true,
        semanal boolean NOT NULL DEFAULT true,
        mensal boolean NOT NULL DEFAULT true,
        hora smallint NOT NULL DEFAULT 21 CHECK (hora BETWEEN 0 AND 23),
        ultimo_diario char(10),
        ultimo_semanal char(10),
        ultimo_mensal char(7)
      );
      INSERT INTO aviso_config (id) VALUES (1);`);
  }
  async down(q: QueryRunner) {
    await q.query('DROP TABLE aviso_config; DROP TABLE inscricao_push;');
  }
}
