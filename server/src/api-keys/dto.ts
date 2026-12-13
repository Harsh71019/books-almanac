import { createZodDto } from 'nestjs-zod';
import { createApiKeySchema, objectIdParamSchema } from '@reading-almanac/shared';

export class CreateApiKeyDto extends createZodDto(createApiKeySchema) {}
export class ObjectIdParamDto extends createZodDto(objectIdParamSchema) {}
