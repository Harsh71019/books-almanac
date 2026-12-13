import { Body, Controller, Delete, ForbiddenException, Get, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserDocument } from '../users/user.schema';
import { ApiKeysService } from './api-keys.service';
import { CreateApiKeyDto, ObjectIdParamDto } from './dto';

type AuthenticatedRequest = Request & { authMethod?: 'jwt' | 'api-key' };

@Controller('api-keys')
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest, @CurrentUser() user: UserDocument) {
    this.assertSessionAuth(req);
    return this.apiKeysService.list(user._id.toString());
  }

  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @CurrentUser() user: UserDocument,
    @Body() dto: CreateApiKeyDto
  ) {
    this.assertSessionAuth(req);
    return this.apiKeysService.create(user._id.toString(), dto.name);
  }

  @Delete(':id')
  remove(
    @Req() req: AuthenticatedRequest,
    @CurrentUser() user: UserDocument,
    @Param() params: ObjectIdParamDto
  ) {
    this.assertSessionAuth(req);
    return this.apiKeysService.remove(user._id.toString(), params.id);
  }

  private assertSessionAuth(req: AuthenticatedRequest) {
    if (req.authMethod === 'api-key') {
      throw new ForbiddenException('API keys cannot manage API keys');
    }
  }
}
