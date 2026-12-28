import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cartões e contas (carteira), limites por categoria e metas de economia.
 * Cria um cartão de crédito padrão e liga a ele tudo o que já foi lançado. O nome muda na tela Carteira.
 */
export class CarteirasLimitesMetas1767200000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
      CREATE TABLE carteira (
        id serial PRIMARY KEY, nome varchar(60) NOT NULL,
        tipo varchar(20) NOT NULL CHECK (tipo IN ('credito', 'debito', 'emprestimo', 'consignado', 'fiado', 'dinheiro', 'outro')),
        cor varchar(9) NOT NULL DEFAULT '#3263f5',
        dia_vencimento smallint CHECK (dia_vencimento BETWEEN 1 AND 31),
        dia_fechamento smallint CHECK (dia_fechamento BETWEEN 1 AND 31),
        limite int CHECK (limite >= 0),
        ativa boolean NOT NULL DEFAULT true);
      ALTER TABLE gasto ADD COLUMN carteira_id int REFERENCES carteira(id) ON DELETE SET NULL;
      ALTER TABLE parcelada ADD COLUMN carteira_id int REFERENCES carteira(id) ON DELETE SET NULL;
      ALTER TABLE fixa ADD COLUMN carteira_id int REFERENCES carteira(id) ON DELETE SET NULL;
      CREATE TABLE limite (categoria varchar(40) PRIMARY KEY, valor int NOT NULL CHECK (valor > 0));
      CREATE TABLE meta (
        id serial PRIMARY KEY, nome varchar(60) NOT NULL, alvo int NOT NULL CHECK (alvo > 0),
        guardado int NOT NULL DEFAULT 0 CHECK (guardado >= 0), prazo char(7), cor varchar(9) NOT NULL DEFAULT '#3263f5');
      INSERT INTO carteira (nome, tipo, cor) VALUES ('Cartão de crédito', 'credito', '#2f63e0');
      UPDATE gasto SET carteira_id = (SELECT min(id) FROM carteira);
      UPDATE parcelada SET carteira_id = (SELECT min(id) FROM carteira);
      UPDATE fixa SET carteira_id = (SELECT min(id) FROM carteira);`);
  }
  async down(q: QueryRunner) {
    await q.query(`
      DROP TABLE meta, limite;
      ALTER TABLE fixa DROP COLUMN carteira_id; ALTER TABLE parcelada DROP COLUMN carteira_id; ALTER TABLE gasto DROP COLUMN carteira_id;
      DROP TABLE carteira;`);
  }
}
