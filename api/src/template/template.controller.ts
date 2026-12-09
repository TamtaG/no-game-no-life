import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { CurrentUserService } from '../current-user/current-user.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { mondayParam } from '../weeks/monday.js';
import { putTemplateSchema, type PutTemplate } from './template.schemas.js';
import { TemplateService, type TemplateResponse } from './template.service.js';

@Controller()
export class TemplateController {
  constructor(
    private readonly template: TemplateService,
    private readonly currentUser: CurrentUserService,
    private readonly prisma: PrismaService,
  ) {}

  /** GET /categories → the categories a block can have, for the edit form. */
  @Get('categories')
  async categories(): Promise<{ key: string; color: string }[]> {
    return this.prisma.category.findMany({ select: { key: true, color: true }, orderBy: { key: 'asc' } });
  }

  @Get('template')
  async get(): Promise<TemplateResponse> {
    return this.template.get(await this.currentUser.id());
  }

  /** PUT /template { blocks: [...] } replaces the whole normal week. Existing weeks don't change. */
  @Put('template')
  async replace(@Body({ schema: putTemplateSchema }) body: PutTemplate): Promise<TemplateResponse> {
    return this.template.replace(await this.currentUser.id(), body);
  }

  /** POST /weeks/2026-12-07/save-as-template → that week's blocks become the normal week. */
  @Post('weeks/:monday/save-as-template')
  @HttpCode(200)
  async saveFromWeek(@Param('monday', { schema: mondayParam }) monday: Date): Promise<TemplateResponse> {
    return this.template.saveFromWeek(await this.currentUser.id(), monday);
  }
}
