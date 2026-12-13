import { createZodDto } from 'nestjs-zod';
import {
  addPlanItemSchema,
  planItemParamSchema,
  updatePlanItemSchema,
  upsertYearPlanSchema,
  yearParamSchema
} from '@reading-almanac/shared';

export class YearParamDto extends createZodDto(yearParamSchema) {}
export class PlanItemParamDto extends createZodDto(planItemParamSchema) {}
export class UpsertYearPlanDto extends createZodDto(upsertYearPlanSchema) {}
export class AddPlanItemDto extends createZodDto(addPlanItemSchema) {}
export class UpdatePlanItemDto extends createZodDto(updatePlanItemSchema) {}
