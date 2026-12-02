import { Controller, Get } from '@nestjs/common';
import { LedgerServiceService } from './ledger-service.service.js';

@Controller()
export class LedgerServiceController {
  constructor(private readonly ledgerServiceService: LedgerServiceService) {}

  @Get()
  getHello(): string {
    return this.ledgerServiceService.getHello();
  }
}
