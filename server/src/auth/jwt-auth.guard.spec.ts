import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let reflectorMock: jest.Mocked<Reflector>;
  let apiKeysServiceMock: { validateKey: jest.Mock };
  let requestMock: { headers: Record<string, string>; user?: unknown; authMethod?: string };
  let contextMock: ExecutionContext;

  beforeEach(() => {
    reflectorMock = {
      getAllAndOverride: jest.fn()
    } as any;

    apiKeysServiceMock = {
      validateKey: jest.fn()
    };

    requestMock = { headers: {} };

    guard = new JwtAuthGuard(reflectorMock, apiKeysServiceMock as any);

    contextMock = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => requestMock
      })
    } as any;
  });

  it('should return true if route is marked as public', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(true);
    const result = await guard.canActivate(contextMock);
    expect(result).toBe(true);
    expect(reflectorMock.getAllAndOverride).toHaveBeenCalledWith(
      expect.any(String),
      [undefined, undefined]
    );
  });

  it('should authenticate via X-API-Key header when valid', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(false);
    const fakeUser = { _id: 'user-1', username: 'admin' };
    requestMock.headers['x-api-key'] = 'shelf_testkey1234567890';
    apiKeysServiceMock.validateKey.mockResolvedValue(fakeUser);

    const result = await guard.canActivate(contextMock);
    expect(result).toBe(true);
    expect(apiKeysServiceMock.validateKey).toHaveBeenCalledWith('shelf_testkey1234567890');
    expect(requestMock.user).toBe(fakeUser);
    expect(requestMock.authMethod).toBe('api-key');
  });

  it('should authenticate via Authorization Bearer API key when valid', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(false);
    const fakeUser = { _id: 'user-1', username: 'admin' };
    requestMock.headers.authorization = 'Bearer shelf_testkey1234567890';
    apiKeysServiceMock.validateKey.mockResolvedValue(fakeUser);

    const result = await guard.canActivate(contextMock);
    expect(result).toBe(true);
    expect(apiKeysServiceMock.validateKey).toHaveBeenCalledWith('shelf_testkey1234567890');
    expect(requestMock.authMethod).toBe('api-key');
  });

  it('should throw UnauthorizedException when API key is invalid', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(false);
    requestMock.headers['x-api-key'] = 'shelf_badkey';
    apiKeysServiceMock.validateKey.mockResolvedValue(null);

    await expect(guard.canActivate(contextMock)).rejects.toThrow(UnauthorizedException);
  });

  it('should call super.canActivate for JWT Bearer token', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(false);
    requestMock.headers.authorization = 'Bearer header.payload.signature';
    const superCanActivateSpy = jest.spyOn(AuthGuard('jwt').prototype, 'canActivate')
      .mockResolvedValue(true);

    const result = await guard.canActivate(contextMock);
    expect(result).toBe(true);
    expect(superCanActivateSpy).toHaveBeenCalledWith(contextMock);
    expect(requestMock.authMethod).toBe('jwt');

    superCanActivateSpy.mockRestore();
  });
});
