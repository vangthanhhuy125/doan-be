import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ClpiService } from './clpi.service';
import { ClpiPermissionGuard, RequireClpiPermission } from './clpi-permission.guard';
import {
  CreateClpiTaskDto,
  UpdateClpiTaskDto,
  UpdateTaskProgressDto,
  CreateEvidenceDto,
  SaveMonthlyReportDraftDto,
  SubmitMonthlyReportDto,
  SubmitSelfAssessmentDto,
  RequestRevisionDto,
  ApproveEvaluationDto,
  CreateCycleDto,
  UpdateWeightsDto,
  CreateWeightProfileDto,
} from './clpi.dto';

@Controller('clpi')
@UseGuards(ClpiPermissionGuard)
export class ClpiController {
  constructor(private readonly clpiService: ClpiService) {}

  @Get('my-access')
  async getMyAccess(@Req() req: any) {
    return this.clpiService.getMyAccess(req);
  }

  @Get('cycles/current')
  async getCurrentCycle() {
    return this.clpiService.getCurrentCycle();
  }

  @Get('cycles')
  @RequireClpiPermission('clpi-cycles', 'view')
  async getAllCycles() {
    return this.clpiService.getAllCycles();
  }

  @Post('cycles')
  @RequireClpiPermission('clpi-cycles', 'create')
  async createCycle(@Body() dto: CreateCycleDto, @Req() req: any) {
    return this.clpiService.createCycle(dto, req);
  }

  @Put('cycles/:id/lock')
  @RequireClpiPermission('clpi-cycles', 'edit')
  async lockCycle(@Param('id') id: string) {
    return this.clpiService.lockCycle(id);
  }

  @Delete('cycles/:id')
  @RequireClpiPermission('clpi-cycles', 'delete')
  async deleteCycle(@Param('id') id: string) {
    return this.clpiService.deleteCycle(id);
  }

  @Get('dashboard')
  @RequireClpiPermission('clpi-dashboard', 'view')
  async getDashboard(@Req() req: any) {
    return this.clpiService.getDashboard(req);
  }

  @Get('tasks/manage')
  @RequireClpiPermission('clpi-assign-tasks', 'view')
  async getManagedTasks() {
    return this.clpiService.getManagedTasks();
  }

  @Post('tasks')
  @RequireClpiPermission('clpi-assign-tasks', 'create')
  async createTask(@Body() dto: CreateClpiTaskDto, @Req() req: any) {
    return this.clpiService.createTask(dto, req);
  }

  @Get('tasks')
  @RequireClpiPermission('clpi-tasks', 'view')
  async getTasks(@Req() req: any) {
    return this.clpiService.getTasks(req);
  }

  @Get('tasks/:taskId')
  @RequireClpiPermission('clpi-tasks', 'view')
  async getTaskDetail(@Param('taskId') taskId: string) {
    return this.clpiService.getTaskDetail(taskId);
  }

  @Put('tasks/:taskId')
  @RequireClpiPermission('clpi-tasks', 'edit')
  async updateTask(@Param('taskId') taskId: string, @Body() dto: UpdateClpiTaskDto) {
    return this.clpiService.updateTask(taskId, dto);
  }

  @Put('tasks/:taskId/progress')
  @RequireClpiPermission('clpi-tasks', 'edit')
  async updateTaskProgress(
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTaskProgressDto,
    @Req() req: any
  ) {
    return this.clpiService.updateTaskProgress(taskId, dto, req);
  }

  @Post('evidences')
  @RequireClpiPermission('clpi-tasks', 'edit')
  @UseInterceptors(FileInterceptor('file'))
  async createEvidence(
    @Body() dto: CreateEvidenceDto,
    @UploadedFile() file: any,
    @Req() req: any
  ) {
    return this.clpiService.createEvidence(dto, file, req);
  }

  @Delete('evidences/:id')
  @RequireClpiPermission('clpi-tasks', 'edit')
  async deleteEvidence(@Param('id') id: string) {
    return this.clpiService.deleteEvidence(id);
  }

  @Get('monthly-reports/current')
  @RequireClpiPermission('clpi-reports', 'view')
  async getCurrentMonthlyReport(@Req() req: any) {
    return this.clpiService.getCurrentMonthlyReport(req);
  }

  @Put('monthly-reports/:id/draft')
  @RequireClpiPermission('clpi-reports', 'edit')
  async saveMonthlyReportDraft(
    @Param('id') id: string,
    @Body() dto: SaveMonthlyReportDraftDto,
    @Req() req: any
  ) {
    return this.clpiService.saveMonthlyReportDraft(id, dto, req);
  }

  @Post('monthly-reports/:id/submit')
  @RequireClpiPermission('clpi-reports', 'create')
  async submitMonthlyReport(
    @Param('id') id: string,
    @Body() dto: SubmitMonthlyReportDto,
    @Req() req: any
  ) {
    return this.clpiService.submitMonthlyReport(id, dto, req);
  }

  @Get('self-assessment/current')
  @RequireClpiPermission('clpi-self-eval', 'view')
  async getSelfAssessment(@Req() req: any) {
    return this.clpiService.getSelfAssessment(req);
  }

  @Post('self-assessment/submit')
  @RequireClpiPermission('clpi-self-eval', 'create')
  async submitSelfAssessment(@Body() dto: SubmitSelfAssessmentDto, @Req() req: any) {
    return this.clpiService.submitSelfAssessment(dto, req);
  }

  @Get('evaluations/:id')
  @RequireClpiPermission('clpi-evaluations', 'view')
  async getEvaluationDetail(@Param('id') id: string, @Req() req: any) {
    return this.clpiService.getEvaluationDetail(id, req);
  }

  @Get('evaluations/:id/result')
  @RequireClpiPermission('clpi-results', 'view')
  async getEvaluationResult(@Param('id') id: string, @Req() req: any) {
    return this.clpiService.getEvaluationDetail(id, req);
  }

  @Get('review/queue')
  @RequireClpiPermission('clpi-reviews', 'view')
  async getReviewQueue(@Req() req: any) {
    return this.clpiService.getReviewQueue(req);
  }

  @Get('review/:id')
  @RequireClpiPermission('clpi-reviews', 'view')
  async getReviewDetail(@Param('id') id: string, @Req() req: any) {
    return this.clpiService.getEvaluationDetail(id, req);
  }

  @Post('review/:id/request-revision')
  @RequireClpiPermission('clpi-reviews', 'edit')
  async requestRevision(
    @Param('id') id: string,
    @Body() dto: RequestRevisionDto,
    @Req() req: any
  ) {
    return this.clpiService.requestRevision(id, dto, req);
  }

  @Post('review/:id/approve')
  @RequireClpiPermission('clpi-reviews', 'edit')
  async approveEvaluation(
    @Param('id') id: string,
    @Body() dto: ApproveEvaluationDto,
    @Req() req: any
  ) {
    return this.clpiService.approveEvaluation(id, dto, req);
  }

  @Get('unit-dashboard')
  @RequireClpiPermission('clpi-unit-dashboard', 'view')
  async getUnitDashboard(@Query('unitId') unitId?: string) {
    return this.clpiService.getUnitDashboard(unitId);
  }

  @Get('admin-dashboard')
  @RequireClpiPermission('clpi-admin-dashboard', 'view')
  async getAdminDashboard() {
    return this.clpiService.getAdminDashboard();
  }

  @Get('indicators')
  async getIndicatorsConfig() {
    return this.clpiService.getIndicatorsConfig();
  }

  @Put('indicators/weights')
  @RequireClpiPermission('clpi-indicators', 'edit')
  async updateWeights(@Body() dto: UpdateWeightsDto) {
    return this.clpiService.updateWeights(dto);
  }

  @Post('indicators/profiles')
  @RequireClpiPermission('clpi-indicators', 'create')
  async createWeightProfile(@Body() dto: CreateWeightProfileDto) {
    return this.clpiService.createWeightProfile(dto);
  }

  @Delete('indicators/profiles/:id')
  @RequireClpiPermission('clpi-indicators', 'delete')
  async deleteWeightProfile(@Param('id') id: string) {
    return this.clpiService.deleteWeightProfile(id);
  }

  @Get('analytics')
  @RequireClpiPermission('clpi-analytics', 'view')
  async getAnalytics() {
    return this.clpiService.getAnalytics();
  }
}