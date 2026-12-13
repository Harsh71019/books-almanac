import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomObjectId } from '../../test/helpers/factories';
import { ApiKeysController } from './api-keys.controller';
import { ApiKeysService } from './api-keys.service';

describe('ApiKeysController', () => {
  let controller: ApiKeysController;
  let serviceMock: any;
  const user = { _id: { toString: () => randomObjectId() } } as any;

  beforeEach(async () => {
    serviceMock = {
      list: jest.fn(),
      create: jest.fn(),
      remove: jest.fn()
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ApiKeysController],
      providers: [{ provide: ApiKeysService, useValue: serviceMock }]
    }).compile();

    controller = module.get<ApiKeysController>(ApiKeysController);
  });

  it('should delegate list/create/remove for jwt sessions', async () => {
    const req = { authMethod: 'jwt' } as any;
    await controller.list(req, user);
    await controller.create(req, user, { name: 'Proxmox AI' });
    await controller.remove(req, user, { id: '507f1f77bcf86cd799439011' });

    expect(serviceMock.list).toHaveBeenCalled();
    expect(serviceMock.create).toHaveBeenCalledWith(expect.any(String), 'Proxmox AI');
    expect(serviceMock.remove).toHaveBeenCalledWith(expect.any(String), '507f1f77bcf86cd799439011');
  });

  it('should forbid API keys from managing API keys', () => {
    const req = { authMethod: 'api-key' } as any;
    expect(() => controller.list(req, user)).toThrow(ForbiddenException);
    expect(() => controller.create(req, user, { name: 'X' })).toThrow(ForbiddenException);
    expect(() => controller.remove(req, user, { id: '507f1f77bcf86cd799439011' })).toThrow(ForbiddenException);
  });
});
