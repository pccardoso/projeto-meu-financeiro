import { Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DataSource, EntityManager, EntityTarget, MoreThanOrEqual, ObjectLiteral } from 'typeorm';
import { comparar, Dados, resumir, salarioNoMes, somarMes } from './calculo';
import { ConfigDto, FixaDto } from './dto';
import { Carteira, Config, Extra, Fixa, FixaAjuste, Gasto, Limite, Meta, Parcelada, Salario } from './entidades';

const mesAtual = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: process.env.FUSO || 'America/Fortaleza', year: 'numeric', month: '2-digit' })
    .format(new Date()).slice(0, 7);

@Injectable()
export class FinancasService implements OnApplicationBootstrap {
  private readonly log = new Logger('Financas');
  constructor(private readonly db: DataSource) {}

  /**
   * Na primeira subida, com o banco vazio, carrega seed/dados.json (seus dados, fora do Git).
   * Sem ele, usa seed/dados.exemplo.json, com valores fictícios.
   */
  async onApplicationBootstrap() {
    if (await this.db.getRepository(Config).existsBy({ id: 1 })) return;
    const ler = (nome: string) => readFile(join(process.cwd(), 'seed', nome), 'utf8');
    const texto = await ler('dados.json').catch(() => {
      this.log.warn('seed/dados.json não existe: carregando os dados de exemplo (seed/dados.exemplo.json).');
      return ler('dados.exemplo.json');
    });
    const d: Dados = JSON.parse(texto);
    await this.db.transaction(async (t) => {
      // A migration cria um cartão padrão. Se a cópia trouxer os seus, eles substituem o padrão.
      const padrao = await t.find(Carteira);
      const carteiras = new Map<number, number>();
      if (d.carteiras?.length) {
        await t.delete(Carteira, {});
        for (const { id, ...c } of d.carteiras) carteiras.set(id, (await t.insert(Carteira, c)).identifiers[0].id);
      }
      const carteira = (id?: number | null) => (d.carteiras?.length ? (id ? carteiras.get(id) ?? null : null) : padrao[0]?.id ?? null);
      const comCarteira = <T extends { carteiraId?: number | null }>(l: T[]) => l.map((i) => ({ ...i, carteiraId: carteira(i.carteiraId) }));
      await t.insert(Config, { ...d.config, id: 1 });
      await t.insert(Salario, d.salarios);
      const novos = new Map<number, number>();
      for (const { id, ...f } of comCarteira(d.fixas)) novos.set(id, (await t.insert(Fixa, f)).identifiers[0].id);
      const semId = <T extends { id: number }>(l: T[]) => l.map(({ id: _, ...r }) => r) as any[];
      if (d.ajustes.length) await t.insert(FixaAjuste, semId(d.ajustes).map((a) => ({ ...a, fixaId: novos.get(a.fixaId) })));
      if (d.parceladas.length) await t.insert(Parcelada, semId(comCarteira(d.parceladas)));
      if (d.gastos.length) await t.insert(Gasto, semId(comCarteira(d.gastos)));
      if (d.extras.length) await t.insert(Extra, semId(d.extras));
      if (d.limites?.length) await t.insert(Limite, d.limites);
      if (d.metas?.length) await t.insert(Meta, semId(d.metas));
    });
    this.log.log(`Dados iniciais carregados: ${d.fixas.length} fixas, ${d.parceladas.length} parceladas, ${d.gastos.length} gastos.`);
  }

  async dados(): Promise<Dados> {
    const m = this.db.manager;
    const [config, salarios, fixas, ajustes, parceladas, gastos, extras, carteiras, limites, metas] = await Promise.all([
      m.findOneByOrFail(Config, { id: 1 }), m.find(Salario), m.find(Fixa), m.find(FixaAjuste), m.find(Parcelada), m.find(Gasto), m.find(Extra),
      m.find(Carteira, { order: { id: 'ASC' } }), m.find(Limite), m.find(Meta, { order: { id: 'ASC' } }),
    ]);
    return { config, salarios, fixas, ajustes, parceladas, gastos, extras, carteiras, limites, metas };
  }

  async resumo(mes?: string) {
    const d = await this.dados();
    const hoje = mesAtual();
    const padrao = hoje < d.config.mesInicial ? d.config.mesInicial : hoje;
    return resumir(d, !mes || mes < d.config.mesInicial ? padrao : mes, hoje);
  }

  async comparativo(mes?: string) {
    const d = await this.dados();
    const hoje = mesAtual();
    const padrao = hoje < d.config.mesInicial ? d.config.mesInicial : hoje;
    return comparar(d, !mes || mes < d.config.mesInicial ? padrao : mes);
  }

  criar<T extends ObjectLiteral>(tipo: EntityTarget<T>, dto: object) {
    return this.db.manager.save(tipo, dto as any);
  }
  async editar<T extends ObjectLiteral>(tipo: EntityTarget<T>, id: number, dto: object) {
    const r = await this.db.manager.update(tipo, id, dto as any);
    if (!r.affected) throw new NotFoundException('Este item não existe mais.');
  }
  async excluir<T extends ObjectLiteral>(tipo: EntityTarget<T>, id: number) {
    const r = await this.db.manager.delete(tipo, id);
    if (!r.affected) throw new NotFoundException('Este item não existe mais.');
  }

  private async fixa(t: EntityManager, id: number) {
    const f = await t.findOne(Fixa, { where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!f) throw new NotFoundException('Esta conta não existe mais.');
    return f;
  }

  criarFixa({ aPartirDe, ...f }: FixaDto) {
    return this.db.manager.save(Fixa, { ...f, inicio: aPartirDe, fim: null });
  }

  /** Muda a conta de um mês em diante, sem mexer nos meses anteriores. */
  editarFixa(id: number, { aPartirDe, ...novo }: FixaDto) {
    return this.db.transaction(async (t) => {
      const f = await this.fixa(t, id);
      let alvo = id;
      if (aPartirDe > f.inicio) {
        alvo = (await t.save(Fixa, { ...novo, inicio: aPartirDe, fim: f.fim })).id;
        await t.update(Fixa, id, { fim: somarMes(aPartirDe, -1) });
        await t.update(FixaAjuste, { fixaId: id, mes: MoreThanOrEqual(aPartirDe) }, { fixaId: alvo });
      } else await t.update(Fixa, id, novo);
      await t.delete(FixaAjuste, { fixaId: alvo, mes: aPartirDe });
    });
  }

  ajustarFixa(id: number, mes: string, valor: number) {
    return this.db.transaction(async (t) => {
      await this.fixa(t, id);
      await t.upsert(FixaAjuste, { fixaId: id, mes, valor }, ['fixaId', 'mes']);
    });
  }

  /** Encerra a partir do mês. Se ela começou nesse mês, some de vez. */
  encerrarFixa(id: number, mes: string) {
    return this.db.transaction(async (t) => {
      const f = await this.fixa(t, id);
      if (mes <= f.inicio) return void (await t.delete(Fixa, id));
      await t.update(Fixa, id, { fim: somarMes(mes, -1) });
      await t.delete(FixaAjuste, { fixaId: id, mes: MoreThanOrEqual(mes) });
    });
  }

  salvarLimite(categoria: string, valor: number) {
    return valor > 0
      ? this.db.manager.upsert(Limite, { categoria, valor }, ['categoria'])
      : this.db.manager.delete(Limite, { categoria });
  }

  salvarConfig(c: ConfigDto) {
    return this.db.transaction(async (t) => {
      await t.update(Config, 1, { guardado: c.guardado, guardadoMes: c.guardadoMes, estimativaDiaADia: c.estimativaDiaADia });
      const salarios = await t.find(Salario);
      if (salarioNoMes(salarios, c.salarioAPartirDe) !== c.salario)
        await t.upsert(Salario, { aPartirDe: c.salarioAPartirDe, valor: c.salario }, ['aPartirDe']);
    });
  }
}
