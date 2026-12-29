import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Injectable, Logger, Post, Put, UseGuards } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { DataSource } from 'typeorm';
import webpush from 'web-push';
import { somarMes } from '../financas/calculo';
import { FinancasService } from '../financas/financas.service';
import { AvisoConfig, InscricaoPush } from './entidades';
import { Aviso, agoraNoFuso, avisoCarteiras, avisoDiario, avisoMensal, avisoSemanal, diasEntre } from './mensagens';

/** O aviso dos cartões e contas sai sempre neste horário, dia sim, dia não. */
export const HORA_CARTEIRAS = 8;
/**
 * Deve sair agora? Só de manhã (8h até antes do meio-dia, para cobrir um servidor reiniciando às 8h)
 * e quando o último foi há 2 dias ou mais (ou nunca saiu).
 */
export const carteirasAgora = (ultimo: string | null, hoje: string, hora: number) =>
  hora >= HORA_CARTEIRAS && hora < 12 && (!ultimo || diasEntre(ultimo, hoje) >= 2);

const fuso = () => process.env.FUSO || 'America/Fortaleza';

/**
 * Só aceitamos endereços dos serviços de push dos navegadores (Google, Mozilla, Microsoft, Apple).
 * O servidor faz requisições para esse endereço: sem a lista, daria para apontá-lo para qualquer lugar.
 */
const SERVICOS_PUSH = ['fcm.googleapis.com', '.googleapis.com', '.push.services.mozilla.com', '.notify.windows.com', '.push.apple.com'];
export function endpointPermitido(endpoint: string) {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && !u.port && SERVICOS_PUSH.some((s) => (s.startsWith('.') ? u.hostname.endsWith(s) : u.hostname === s));
  } catch { return false; }
}

/* ---------- DTOs ---------- */
class Chaves {
  @IsString() @MaxLength(200) p256dh: string;
  @IsString() @MaxLength(100) auth: string;
}
class InscricaoDto {
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'Endereço de aviso inválido.' }) @MaxLength(1000) endpoint: string;
  @ValidateNested() @Type(() => Chaves) keys: Chaves;
  @IsOptional() @IsString() @MaxLength(120) aparelho?: string;
}
class EndpointDto { @IsString() @MaxLength(1000) endpoint: string; }
class ConfigAvisosDto {
  @IsBoolean() diario: boolean;
  @IsBoolean() semanal: boolean;
  @IsBoolean() mensal: boolean;
  @IsBoolean() carteiras: boolean;
  @IsInt() @Min(0, { message: 'Escolha uma hora entre 0 e 23.' }) @Max(23, { message: 'Escolha uma hora entre 0 e 23.' }) hora: number;
}
type TipoAviso = 'diario' | 'semanal' | 'mensal' | 'carteiras';
class TesteDto { @IsIn(['diario', 'semanal', 'mensal', 'carteiras']) tipo: TipoAviso; }

@Injectable()
export class AvisosService {
  private readonly log = new Logger('Avisos');
  readonly disponivel: boolean;

  constructor(private readonly db: DataSource, private readonly financas: FinancasService) {
    const publica = process.env.VAPID_PUBLICA, privada = process.env.VAPID_PRIVADA;
    this.disponivel = !!(publica && privada);
    if (this.disponivel) webpush.setVapidDetails(process.env.VAPID_CONTATO || 'mailto:avisos@meu-controle.invalid', publica!, privada!);
    else this.log.warn('VAPID_PUBLICA/VAPID_PRIVADA não definidas: avisos no celular desligados.');
  }

  private get inscricoes() { return this.db.getRepository(InscricaoPush); }
  private get configs() { return this.db.getRepository(AvisoConfig); }
  config() { return this.configs.findOneByOrFail({ id: 1 }); }

  async estado() {
    const c = await this.config();
    return {
      disponivel: this.disponivel, chave: this.disponivel ? process.env.VAPID_PUBLICA : null,
      diario: c.diario, semanal: c.semanal, mensal: c.mensal, carteiras: c.carteiras, hora: c.hora, horaCarteiras: HORA_CARTEIRAS, aparelhos: await this.inscricoes.count(),
    };
  }
  async salvarConfig(d: ConfigAvisosDto) {
    await this.configs.update({ id: 1 }, d);
    return this.estado();
  }
  async inscrever(d: InscricaoDto) {
    if (!endpointPermitido(d.endpoint)) throw new BadRequestException('Esse navegador usa um serviço de avisos que o app não reconhece.');
    await this.inscricoes.upsert({ endpoint: d.endpoint, p256dh: d.keys.p256dh, auth: d.keys.auth, aparelho: d.aparelho ?? null }, ['endpoint']);
    return this.estado();
  }
  async desinscrever(endpoint: string) {
    await this.inscricoes.delete({ endpoint });
    return this.estado();
  }

  /** Manda o aviso para todos os aparelhos; apaga os que o serviço diz que não existem mais. */
  async enviar(a: Aviso) {
    if (!this.disponivel) return 0;
    let enviados = 0;
    for (const i of await this.inscricoes.find()) {
      if (!endpointPermitido(i.endpoint)) { await this.inscricoes.delete({ id: i.id }); continue; }
      try {
        await webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } },
          JSON.stringify({ titulo: a.titulo, corpo: a.corpo, tag: a.tag, url: `/?tela=${a.tela}` }), { TTL: 6 * 3600, urgency: 'normal' });
        enviados++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await this.inscricoes.delete({ id: i.id });
        else this.log.warn(`Falha ao enviar aviso (${status ?? 'sem resposta'}).`);
      }
    }
    return enviados;
  }

  /** Monta o aviso de um tipo com os dados de agora (usado pelo agendador e pelo botão de teste). */
  async montar(tipo: TipoAviso) {
    const d = await this.financas.dados();
    const agora = agoraNoFuso(fuso());
    if (tipo === 'diario') return avisoDiario(d, agora.data);
    if (tipo === 'semanal') return avisoSemanal(d, agora.data);
    if (tipo === 'carteiras') return avisoCarteiras(d, agora.data);
    return avisoMensal(d, somarMes(agora.mes, -1)) ?? { titulo: 'Resumo do mês', corpo: 'O primeiro mês registrado ainda não fechou. O resumo chega no dia 1.', tela: 'comparar', tag: 'mensal' };
  }

  /**
   * A cada 10 minutos: passou da hora escolhida e o aviso de hoje ainda não saiu? Manda.
   * Assim um servidor reiniciado na hora do aviso ainda manda no mesmo dia.
   */
  @Cron('*/10 * * * *')
  async verificar() {
    if (!this.disponivel || !(await this.inscricoes.count())) return;
    const c = await this.config();
    const agora = agoraNoFuso(fuso());
    const marcar = (campo: Partial<AvisoConfig>) => this.configs.update({ id: 1 }, campo);

    // Cartões e contas: horário fixo, independente do horário dos outros avisos.
    if (c.carteiras && carteirasAgora(c.ultimoCarteiras, agora.data, agora.hora)) {
      await marcar({ ultimoCarteiras: agora.data });
      await this.enviar(avisoCarteiras(await this.financas.dados(), agora.data));
    }

    if (agora.hora < c.hora) return;
    const d = await this.financas.dados();

    if (c.diario && c.ultimoDiario !== agora.data) {
      await marcar({ ultimoDiario: agora.data });
      await this.enviar(avisoDiario(d, agora.data));
    }
    if (c.semanal && agora.domingo && c.ultimoSemanal !== agora.data) {
      await marcar({ ultimoSemanal: agora.data });
      await this.enviar(avisoSemanal(d, agora.data));
    }
    if (c.mensal && agora.dia === 1 && c.ultimoMensal !== agora.mes) {
      await marcar({ ultimoMensal: agora.mes });
      const a = avisoMensal(d, somarMes(agora.mes, -1));
      if (a) await this.enviar(a);
    }
  }
}

@Controller('avisos')
export class AvisosController {
  constructor(private readonly s: AvisosService) {}
  @Get() estado() { return this.s.estado(); }
  @Put() salvar(@Body() d: ConfigAvisosDto) { return this.s.salvarConfig(d); }
  @Post('inscricao') inscrever(@Body() d: InscricaoDto) { return this.s.inscrever(d); }
  @Delete('inscricao') desinscrever(@Body() d: EndpointDto) { return this.s.desinscrever(d.endpoint); }

  @UseGuards(ThrottlerGuard) @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @Post('teste') @HttpCode(200)
  async teste(@Body() d: TesteDto) {
    if (!this.s.disponivel) throw new BadRequestException('Os avisos não estão configurados no servidor (faltam as chaves VAPID).');
    const aviso = await this.s.montar(d.tipo);
    return { enviados: await this.s.enviar(aviso), aviso };
  }
}
