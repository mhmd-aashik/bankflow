import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  ParseUUIDPipe,
  Headers,
  BadRequestException,
} from '@nestjs/common';

import { TransfersService } from './transfers.service.js';
import { CreateTransferDto } from './dto/create-transfer.dto.js';

@Controller('transfers')
export class TransfersController {
  constructor(private readonly service: TransfersService) {}

  @Post()
  create(
    @Body() dto: CreateTransferDto,
    @Headers('idempotency-key') key: string,
  ) {
    if (!key || !/^[a-zA-Z0-9_-]{1,100}$/.test(key)) {
      throw new BadRequestException(
        'A valid Idempotency-Key header is required',
      );
    }

    return this.service.create(dto, key);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findById(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findById(id);
  }
}
