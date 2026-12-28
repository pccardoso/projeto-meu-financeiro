import { MigrationInterface, QueryRunner } from 'typeorm';
import { gerarHash } from '../auth/senha';

/**
 * Usuário do app: entra com e-mail e senha.
 * O primeiro usuário vem do .env (USUARIO_NOME, USUARIO_EMAIL, USUARIO_SENHA) e a senha é gravada só como hash scrypt.
 * Depois da primeira subida essas variáveis não são mais lidas: nome, e-mail, senha e foto mudam na tela Ajustes.
 * "sessao" sobe a cada troca de senha e derruba as sessões antigas.
 */
export class Usuario1767300000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    const nome = process.env.USUARIO_NOME?.trim() || 'Eu';
    const email = process.env.USUARIO_EMAIL?.trim();
    const senha = process.env.USUARIO_SENHA ?? '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || senha.length < 8)
      throw new Error('Confira o .env: defina USUARIO_EMAIL (um e-mail válido) e USUARIO_SENHA (mínimo de 8 caracteres) para criar o primeiro usuário.');
    await q.query(`
      CREATE TABLE usuario (
        id serial PRIMARY KEY,
        nome varchar(80) NOT NULL,
        email varchar(160) NOT NULL,
        senha text NOT NULL,
        foto text,
        sessao int NOT NULL DEFAULT 1
      );
      CREATE UNIQUE INDEX usuario_email ON usuario (lower(email));`);
    await q.query('INSERT INTO usuario (nome, email, senha) VALUES ($1, $2, $3)', [nome.slice(0, 80), email, await gerarHash(senha)]);
  }
  async down(q: QueryRunner) {
    await q.query('DROP TABLE usuario');
  }
}
