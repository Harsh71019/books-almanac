import { ExecutionContext, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { isObservable, lastValueFrom } from 'rxjs';
import { ApiKeysService } from '../api-keys/api-keys.service';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';

type AuthenticatedRequest = Request & {
  user?: unknown;
  authMethod?: 'jwt' | 'api-key';
};

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly apiKeysService?: ApiKeysService
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass()
    ]);

    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const apiKey = this.extractApiKey(request);

    if (apiKey !== null) {
      if (!apiKey || !this.apiKeysService) {
        throw new UnauthorizedException('Invalid API key');
      }
      const user = await this.apiKeysService.validateKey(apiKey);
      if (!user) {
        throw new UnauthorizedException('Invalid API key');
      }
      request.user = user;
      request.authMethod = 'api-key';
      return true;
    }

    const result = super.canActivate(context);
    const activated = isObservable(result) ? await lastValueFrom(result) : await result;
    if (activated) {
      request.authMethod = 'jwt';
    }
    return Boolean(activated);
  }

  private extractApiKey(request: Request | undefined): string | null {
    const xApiKey = request?.headers?.['x-api-key'];
    if (typeof xApiKey === 'string') {
      return xApiKey.trim();
    }
    if (Array.isArray(xApiKey) && xApiKey.length > 0) {
      return xApiKey[0].trim();
    }

    const authHeader = request?.headers?.authorization;
    if (typeof authHeader === 'string') {
      const match = authHeader.match(/^Bearer\s+(.+)$/i);
      if (match) {
        const token = match[1].trim();
        if (token.startsWith('shelf_') || token.split('.').length !== 3) {
          return token;
        }
      }
    }

    return null;
  }
}
