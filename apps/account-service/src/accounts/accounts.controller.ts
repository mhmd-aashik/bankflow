import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';

import { AccountsService } from './accounts.service.js';
import { CreateAccountDto } from './dto/create-account.dto.js';
import { UpdateBalanceDto } from './dto/update-balance.dto.js';

@Controller('accounts')
export class AccountsController {
  constructor(private readonly service: AccountsService) {}

  @Post()
  create(@Body() dto: CreateAccountDto) {
    return this.service.create(dto);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findById(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findById(id);
  }

  @Post(':id/debit')
  debit(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBalanceDto) {
    return this.service.debit(id, dto.amount, dto.operationId);
  }

  @Post(':id/credit')
  credit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBalanceDto,
  ) {
    return this.service.credit(id, dto.amount, dto.operationId);
  }

  @Post(':id/refund')
  refund(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBalanceDto,
  ) {
    return this.service.refund(id, dto.amount, dto.operationId);
  }
}
