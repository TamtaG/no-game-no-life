import { Controller, Get } from '@nestjs/common';
import { AppService, HealthStatus } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  /** Liveness + database check: GET /health */
  @Get('health')
  health(): Promise<HealthStatus> {
    return this.appService.health();
  }
}
