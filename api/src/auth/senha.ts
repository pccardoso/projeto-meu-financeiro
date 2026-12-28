import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

/* ---------- Senha: scrypt com sal, no formato scrypt$N$r$p$sal$hash ---------- */
const derivar = promisify(scrypt) as (s: string, sal: Buffer, n: number, o: object) => Promise<Buffer>;
const MEMORIA = 64 * 1024 * 1024;
export async function gerarHash(senha: string) {
  const sal = randomBytes(16), [N, r, p] = [16384, 8, 1];
  const h = await derivar(senha, sal, 64, { N, r, p, maxmem: MEMORIA });
  return `scrypt$${N}$${r}$${p}$${sal.toString('base64')}$${h.toString('base64')}`;
}
export async function conferir(senha: string, guardado: string) {
  const [alg, N, r, p, sal, hash] = guardado.split('$');
  if (alg !== 'scrypt') return false;
  const esperado = Buffer.from(hash, 'base64');
  const h = await derivar(senha, Buffer.from(sal, 'base64'), esperado.length, { N: +N, r: +r, p: +p, maxmem: MEMORIA });
  return timingSafeEqual(h, esperado);
}
