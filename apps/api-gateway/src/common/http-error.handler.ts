import {
  HttpException,
  BadGatewayException,
  GatewayTimeoutException,
} from '@nestjs/common';

import { isAxiosError } from 'axios';

export function handleHttpError(error: unknown): never {
  if (isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      throw new GatewayTimeoutException('Upstream service timed out');
    }

    if (error.response) {
      throw new HttpException(error.response.data, error.response.status);
    }
  }

  throw new BadGatewayException('Upstream service unavailable');
}
