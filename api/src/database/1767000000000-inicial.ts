import { MigrationInterface, QueryRunner } from 'typeorm';

export class Inicial1767000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
      CREATE TABLE config (
        id int PRIMARY KEY CHECK (id = 1), mes_inicial char(7) NOT NULL,
        guardado int NOT NULL DEFAULT 0, guardado_mes char(7) NOT NULL,
        estimativa_dia_a_dia int NOT NULL DEFAULT 0 CHECK (estimativa_dia_a_dia >= 0));
      CREATE TABLE salario (a_partir_de char(7) PRIMARY KEY, valor int NOT NULL CHECK (valor >= 0));
      CREATE TABLE fixa (
        id serial PRIMARY KEY, nome varchar(80) NOT NULL, categoria varchar(40) NOT NULL,
        valor int NOT NULL CHECK (valor >= 0), inicio char(7) NOT NULL, fim char(7));
      CREATE TABLE fixa_ajuste (
        id serial PRIMARY KEY, fixa_id int NOT NULL REFERENCES fixa(id) ON DELETE CASCADE,
        mes char(7) NOT NULL, valor int NOT NULL CHECK (valor >= 0), UNIQUE (fixa_id, mes));
      CREATE TABLE parcelada (
        id serial PRIMARY KEY, nome varchar(80) NOT NULL, loja varchar(80), categoria varchar(40) NOT NULL,
        mes_ref char(7) NOT NULL, parcela int NOT NULL CHECK (parcela >= 1), total int NOT NULL,
        valor_fatura int NOT NULL CHECK (valor_fatura > 0),
        minha_parte int NOT NULL DEFAULT 100 CHECK (minha_parte BETWEEN 1 AND 100), CHECK (parcela <= total));
      CREATE TABLE gasto (
        id serial PRIMARY KEY, mes char(7) NOT NULL, data date, descricao varchar(80) NOT NULL,
        categoria varchar(40) NOT NULL, valor int NOT NULL CHECK (valor > 0));
      CREATE INDEX gasto_mes ON gasto (mes);
      CREATE TABLE extra (
        id serial PRIMARY KEY, mes char(7) NOT NULL, descricao varchar(80) NOT NULL, valor int NOT NULL CHECK (valor > 0));
      CREATE INDEX extra_mes ON extra (mes);`);
  }
  async down(q: QueryRunner) {
    await q.query('DROP TABLE extra, gasto, parcelada, fixa_ajuste, fixa, salario, config');
  }
}
