import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { SystemConfigService } from './system-config.service';
import {
  UpdateSystemConfigDto,
  CreateSystemConfigDto,
  UpdatePositionItemDto,
  CreatePositionGroupDto,
  UpdatePositionGroupDto,
} from './system-config.dto';

@Controller('system-config')
export class SystemConfigController {
  constructor(private readonly systemConfigService: SystemConfigService) {}

  @Get()
  async getConfig() {
    return await this.systemConfigService.getConfigData();
  }

  @Put()
  async updateConfig(@Body() body: UpdateSystemConfigDto) {
    return await this.systemConfigService.updateConfigData(body);
  }

  @Post('position-groups')
  async createPositionGroup(@Body() dto: CreatePositionGroupDto) {
    return await this.systemConfigService.createPositionGroup(dto);
  }

  @Put('position-groups/:id')
  async updatePositionGroup(@Param('id') id: string, @Body() dto: UpdatePositionGroupDto) {
    return await this.systemConfigService.updatePositionGroup(id, dto);
  }

  @Delete('position-groups/:id')
  async deletePositionGroup(@Param('id') id: string) {
    return await this.systemConfigService.deletePositionGroup(id);
  }

  @Post()
  async createPosition(@Body() dto: CreateSystemConfigDto) {
    return await this.systemConfigService.createPosition(dto);
  }

  @Put(':id')
  async updatePosition(@Param('id') id: string, @Body() dto: UpdatePositionItemDto) {
    return await this.systemConfigService.updatePosition(id, dto);
  }

  @Delete(':id')
  async deletePosition(@Param('id') id: string) {
    return await this.systemConfigService.deletePosition(id);
  }
}