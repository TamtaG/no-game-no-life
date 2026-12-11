import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { AppService, HealthStatus } from './app.service.js';

/** Open to everyone: used to check the API and database are up. */
@Public()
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
