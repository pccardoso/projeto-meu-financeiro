import {
  BadRequestException, Body, CanActivate, ConflictException, Controller, Delete, ExecutionContext, Get, HttpCode, Injectable,
  Post, Put, Req, Res, SetMetadata, UnauthorizedException, UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import type { CookieOptions, Request, Response } from 'express';
import { DataSource } from 'typeorm';
import { Usuario } from '../financas/entidades';
import { conferir, gerarHash } from './senha';

const COOKIE = 'sessao';
const DIAS = 30;
export const cookieSeguro = () => process.env.COOKIE_SECURE !== 'false';
const opcoes = (): CookieOptions => ({ httpOnly: true, sameSite: 'strict', secure: cookieSeguro(), path: '/' });
export const segredo = () => process.env.JWT_SECRET!;
export const Publico = () => SetMetadata('publico', true);

// Hash de uma senha qualquer: usado quando o e-mail não existe, para o tempo de resposta não denunciar isso.
let falso: Promise<string> | undefined;

/* ---------- DTOs ---------- */
class LoginDto {
  @IsEmail({}, { message: 'Digite um e-mail válido.' }) @MaxLength(160) email: string;
  @IsString() @MaxLength(200) senha: string;
}
class PerfilDto {
  @IsString() @MinLength(1, { message: 'Digite seu nome.' }) @MaxLength(80) nome: string;
  @IsEmail({}, { message: 'Digite um e-mail válido.' }) @MaxLength(160) email: string;
}
class SenhaDto {
  @IsString() @MaxLength(200) atual: string;
  @IsString() @MinLength(8, { message: 'A nova senha precisa ter pelo menos 8 caracteres.' }) @MaxLength(200) nova: string;
}
class FotoDto {
  // Foto já reduzida no navegador (256 px). 400 mil caracteres é bem mais que o necessário.
  @IsString() @MaxLength(400_000, { message: 'A foto é grande demais.' })
  @Matches(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, { message: 'Envie uma imagem JPG, PNG ou WebP.' })
  foto: string;
}

interface Sessao { sub: number; v: number }
type ComUsuario = Request & { usuario?: Usuario };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly refletor: Reflector, private readonly db: DataSource) {}
  async canActivate(c: ExecutionContext) {
    if (this.refletor.getAllAndOverride('publico', [c.getHandler(), c.getClass()])) return true;
    const req = c.switchToHttp().getRequest<ComUsuario>();
    try {
      const s = await this.jwt.verifyAsync<Sessao>(req.cookies?.[COOKIE], { algorithms: ['HS256'] });
      const u = await this.db.getRepository(Usuario).findOneBy({ id: s.sub });
      if (!u || u.sessao !== s.v) throw new Error('sessão antiga');
      req.usuario = u;
      return true;
    } catch {
      throw new UnauthorizedException('Entre com seu e-mail e senha.');
    }
  }
}

const publico = (u: Usuario) => ({ nome: u.nome, email: u.email, foto: u.foto });

@Controller('auth')
export class AuthController {
  constructor(private readonly jwt: JwtService, private readonly db: DataSource) {}
  private get usuarios() { return this.db.getRepository(Usuario); }
  private async abrirSessao(res: Response, u: Usuario) {
    res.cookie(COOKIE, await this.jwt.signAsync({ sub: u.id, v: u.sessao } satisfies Sessao), { ...opcoes(), maxAge: DIAS * 86_400_000 });
  }

  @Publico() @UseGuards(ThrottlerGuard) @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('entrar') @HttpCode(204)
  async entrar(@Body() d: LoginDto, @Res({ passthrough: true }) res: Response) {
    const u = await this.usuarios.createQueryBuilder('u').where('lower(u.email) = lower(:e)', { e: d.email.trim() }).getOne();
    const ok = u ? await conferir(d.senha, u.senha) : (await conferir(d.senha, await (falso ??= gerarHash('x'))), false);
    if (!u || !ok) throw new UnauthorizedException('E-mail ou senha incorretos.');
    await this.abrirSessao(res, u);
  }

  @Publico() @Post('sair') @HttpCode(204)
  sair(@Res({ passthrough: true }) res: Response) { res.clearCookie(COOKIE, opcoes()); }

  @Get('eu') eu(@Req() req: ComUsuario) { return publico(req.usuario!); }

  @Put('perfil') async perfil(@Req() req: ComUsuario, @Body() d: PerfilDto) {
    const u = req.usuario!;
    const email = d.email.trim();
    const outro = await this.usuarios.createQueryBuilder('u').where('lower(u.email) = lower(:e) AND u.id <> :id', { e: email, id: u.id }).getOne();
    if (outro) throw new ConflictException('Esse e-mail já está em uso.');
    Object.assign(u, { nome: d.nome.trim(), email });
    return publico(await this.usuarios.save(u));
  }

  @UseGuards(ThrottlerGuard) @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Put('senha') @HttpCode(204)
  async senha(@Req() req: ComUsuario, @Body() d: SenhaDto, @Res({ passthrough: true }) res: Response) {
    const u = req.usuario!;
    if (!(await conferir(d.atual, u.senha))) throw new BadRequestException('A senha atual não confere.');
    if (d.atual === d.nova) throw new BadRequestException('A nova senha é igual à atual.');
    u.senha = await gerarHash(d.nova);
    u.sessao += 1; // derruba as outras sessões e mantém esta
    await this.usuarios.save(u);
    await this.abrirSessao(res, u);
  }

  @Put('foto') async foto(@Req() req: ComUsuario, @Body() d: FotoDto) {
    const u = req.usuario!;
    u.foto = d.foto;
    return publico(await this.usuarios.save(u));
  }

  @Delete('foto') async tirarFoto(@Req() req: ComUsuario) {
    const u = req.usuario!;
    u.foto = null;
    return publico(await this.usuarios.save(u));
  }

  static readonly expira = `${DIAS}d` as const;
}
