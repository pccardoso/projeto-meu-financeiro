import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { cookieSeguro } from './auth/auth';

async function iniciar() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Quantidade de proxies na frente (Nginx, Traefik, Railway...). Sem isso, o limite de login contaria o IP do proxy.
  app.set('trust proxy', Number(process.env.PROXIES ?? 1));
  app.use(helmet({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: cookieSeguro() ? [] : null } },
    strictTransportSecurity: cookieSeguro(),
  }));
  app.use('/api', (_: Request, res: Response, next: NextFunction) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  app.useBodyParser('json', { limit: '600kb' }); // cabe a foto de perfil já reduzida
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();
  await app.listen(process.env.PORT || 3000, '0.0.0.0');
}
void iniciar();
