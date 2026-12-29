import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { AuthController, AuthGuard, Publico, segredo } from './auth/auth';
import { AvisosController, AvisosService } from './avisos/avisos';
import { ENTIDADES_AVISOS } from './avisos/entidades';
import { Avisos1767400000000 } from './database/1767400000000-avisos';
import { AvisoCarteiras1767500000000 } from './database/1767500000000-aviso-carteiras';
import { Inicial1767000000000 } from './database/1767000000000-inicial';
import { DiaVencimento1767100000000 } from './database/1767100000000-dia-vencimento';
import { CarteirasLimitesMetas1767200000000 } from './database/1767200000000-carteiras-limites-metas';
import { Usuario1767300000000 } from './database/1767300000000-usuario';
import { ENTIDADES } from './financas/entidades';
import { FinancasController } from './financas/financas.controller';
import { FinancasService } from './financas/financas.service';

function validar(env: Record<string, unknown>) {
  const erros: string[] = [];
  if (!env.DATABASE_URL) erros.push('DATABASE_URL não foi definida');
  if (String(env.JWT_SECRET ?? '').length < 32) erros.push('JWT_SECRET precisa ter pelo menos 32 caracteres (openssl rand -hex 32)');
  if (erros.length) throw new Error(`Confira o .env: ${erros.join('; ')}.`);
  return env;
}

@Controller('saude')
class SaudeController {
  constructor(private readonly db: DataSource) {}
  @Publico() @Get() async ver() { await this.db.query('SELECT 1'); return { ok: true }; }
}

@Module({
  imports: [
    ConfigModule.forRoot({ envFilePath: ['.env', '../.env'], validate: validar }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'postgres', url: process.env.DATABASE_URL, entities: [...ENTIDADES, ...ENTIDADES_AVISOS],
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: process.env.DB_SSL_VERIFICAR !== 'false' } : false,
        migrations: [Inicial1767000000000, DiaVencimento1767100000000, CarteirasLimitesMetas1767200000000, Usuario1767300000000, Avisos1767400000000, AvisoCarteiras1767500000000], migrationsRun: true, synchronize: false,
      }),
    }),
    JwtModule.registerAsync({
      useFactory: () => ({ secret: segredo(), signOptions: { algorithm: 'HS256', expiresIn: AuthController.expira } }),
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ limit: 100, ttl: 60_000 }]),
    ServeStaticModule.forRoot({
      rootPath: process.env.WEB_DIR || join(process.cwd(), 'public'), exclude: ['/api/{*rota}'],
      serveStaticOptions: {
        setHeaders: (res, caminho) =>
          res.setHeader('Cache-Control', caminho.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'),
      },
    }),
  ],
  controllers: [AuthController, FinancasController, AvisosController, SaudeController],
  providers: [FinancasService, AvisosService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
