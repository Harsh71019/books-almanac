import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserDocument } from '../users/user.schema';
import {
  AddPlanItemDto,
  PlanItemParamDto,
  UpdatePlanItemDto,
  UpsertYearPlanDto,
  YearParamDto
} from './dto';
import { PlansService } from './plans.service';

@Controller('plans')
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Get()
  list() {
    return this.plansService.listPlans();
  }

  @Get(':year')
  get(@Param() params: YearParamDto, @CurrentUser() user: UserDocument) {
    return this.plansService.getPlan(params.year, user);
  }

  @Put(':year')
  upsert(
    @Param() params: YearParamDto,
    @Body() dto: UpsertYearPlanDto,
    @CurrentUser() user: UserDocument
  ) {
    return this.plansService.upsertPlan(params.year, dto, user);
  }

  @Post(':year/items')
  addItem(
    @Param() params: YearParamDto,
    @Body() dto: AddPlanItemDto,
    @CurrentUser() user: UserDocument
  ) {
    return this.plansService.addItem(params.year, dto, user);
  }

  @Patch(':year/items/:itemId')
  updateItem(
    @Param() params: PlanItemParamDto,
    @Body() dto: UpdatePlanItemDto,
    @CurrentUser() user: UserDocument
  ) {
    return this.plansService.updateItem(params.year, params.itemId, dto, user);
  }

  @Delete(':year/items/:itemId')
  removeItem(@Param() params: PlanItemParamDto, @CurrentUser() user: UserDocument) {
    return this.plansService.removeItem(params.year, params.itemId, user);
  }
}
