import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { CarteiraDto, ConfigDto, ExtraDto, FixaDto, FixaMesParam, GastoDto, LimiteParam, MesParam, MetaDto, ParceladaDto, ValorDto } from './dto';
import { Carteira, Extra, Gasto, Meta, Parcelada } from './entidades';
import { FinancasService } from './financas.service';

@Controller()
export class FinancasController {
  constructor(private readonly s: FinancasService) {}

  @Get('resumo') atual() { return this.s.resumo(); }
  @Get('resumo/:mes') resumo(@Param() p: MesParam) { return this.s.resumo(p.mes); }
  @Get('comparativo') comparativoAtual() { return this.s.comparativo(); }
  @Get('comparativo/:mes') comparativo(@Param() p: MesParam) { return this.s.comparativo(p.mes); }
  @Get('backup') backup() { return this.s.dados(); }

  @Get('config') async config() { return (await this.s.dados()).config; }
  @Put('config') salvarConfig(@Body() d: ConfigDto) { return this.s.salvarConfig(d); }

  @Post('gastos') criarGasto(@Body() d: GastoDto) { return this.s.criar(Gasto, d); }
  @Put('gastos/:id') editarGasto(@Param('id', ParseIntPipe) id: number, @Body() d: GastoDto) { return this.s.editar(Gasto, id, d); }
  @Delete('gastos/:id') excluirGasto(@Param('id', ParseIntPipe) id: number) { return this.s.excluir(Gasto, id); }

  @Post('extras') criarExtra(@Body() d: ExtraDto) { return this.s.criar(Extra, d); }
  @Put('extras/:id') editarExtra(@Param('id', ParseIntPipe) id: number, @Body() d: ExtraDto) { return this.s.editar(Extra, id, d); }
  @Delete('extras/:id') excluirExtra(@Param('id', ParseIntPipe) id: number) { return this.s.excluir(Extra, id); }

  @Post('parceladas') criarParcelada(@Body() d: ParceladaDto) { return this.s.criar(Parcelada, d); }
  @Put('parceladas/:id') editarParcelada(@Param('id', ParseIntPipe) id: number, @Body() d: ParceladaDto) { return this.s.editar(Parcelada, id, d); }
  @Delete('parceladas/:id') excluirParcelada(@Param('id', ParseIntPipe) id: number) { return this.s.excluir(Parcelada, id); }

  @Post('fixas') criarFixa(@Body() d: FixaDto) { return this.s.criarFixa(d); }
  @Put('fixas/:id') editarFixa(@Param('id', ParseIntPipe) id: number, @Body() d: FixaDto) { return this.s.editarFixa(id, d); }
  @Put('fixas/:id/mes/:mes') ajustarFixa(@Param() p: FixaMesParam, @Body() d: ValorDto) { return this.s.ajustarFixa(p.id, p.mes, d.valor); }
  @Delete('fixas/:id/mes/:mes') encerrarFixa(@Param() p: FixaMesParam) { return this.s.encerrarFixa(p.id, p.mes); }

  @Post('carteiras') criarCarteira(@Body() d: CarteiraDto) { return this.s.criar(Carteira, d); }
  @Put('carteiras/:id') editarCarteira(@Param('id', ParseIntPipe) id: number, @Body() d: CarteiraDto) { return this.s.editar(Carteira, id, d); }
  @Delete('carteiras/:id') excluirCarteira(@Param('id', ParseIntPipe) id: number) { return this.s.excluir(Carteira, id); }

  /** Valor zero tira o limite da categoria. */
  @Put('limites/:categoria') salvarLimite(@Param() p: LimiteParam, @Body() d: ValorDto) { return this.s.salvarLimite(p.categoria, d.valor); }

  @Post('metas') criarMeta(@Body() d: MetaDto) { return this.s.criar(Meta, d); }
  @Put('metas/:id') editarMeta(@Param('id', ParseIntPipe) id: number, @Body() d: MetaDto) { return this.s.editar(Meta, id, d); }
  @Delete('metas/:id') excluirMeta(@Param('id', ParseIntPipe) id: number) { return this.s.excluir(Meta, id); }
}
