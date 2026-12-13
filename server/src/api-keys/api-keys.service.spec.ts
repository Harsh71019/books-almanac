import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { randomObjectId } from '../../test/helpers/factories';
import { UsersService } from '../users/users.service';
import { ApiKey } from './api-key.schema';
import { ApiKeysService } from './api-keys.service';

describe('ApiKeysService', () => {
  let service: ApiKeysService;
  let apiKeyModelMock: any;
  let usersServiceMock: any;
  let configMock: any;

  beforeEach(async () => {
    const queryMock = {
      sort: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn()
    };

    apiKeyModelMock = {
      find: jest.fn().mockReturnValue(queryMock),
      findOne: jest.fn().mockReturnValue(queryMock),
      findOneAndDelete: jest.fn().mockReturnValue(queryMock),
      create: jest.fn(),
      updateOne: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({}) })
    };

    usersServiceMock = {
      findById: jest.fn(),
      getOnlyUser: jest.fn()
    };

    configMock = {
      get: jest.fn().mockReturnValue(undefined)
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApiKeysService,
        { provide: getModelToken(ApiKey.name), useValue: apiKeyModelMock },
        { provide: UsersService, useValue: usersServiceMock },
        { provide: ConfigService, useValue: configMock }
      ]
    }).compile();

    service = module.get<ApiKeysService>(ApiKeysService);
  });

  it('create should hash key and return raw key once', async () => {
    const userId = randomObjectId();
    const id = randomObjectId();
    apiKeyModelMock.create.mockImplementation(async (doc: any) => ({
      toObject: () => ({
        _id: id,
        name: doc.name,
        keyPrefix: doc.keyPrefix,
        lastUsedAt: null,
        createdAt: new Date('2026-01-01T00:00:00Z')
      })
    }));

    const result = await service.create(userId, 'Proxmox AI');
    expect(result.id).toBe(id);
    expect(result.name).toBe('Proxmox AI');
    expect(result.key).toMatch(/^shelf_/);
    expect(result.keyPrefix).toBe(result.key.slice(0, 14));
    expect(apiKeyModelMock.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Proxmox AI',
        keyPrefix: result.keyPrefix,
        keyHash: expect.stringMatching(/^[a-f0-9]{64}$/)
      })
    );
  });

  it('validateKey should match AI_API_KEY env var when configured', async () => {
    const fakeUser = { _id: randomObjectId(), username: 'admin' };
    configMock.get.mockReturnValue('static-ai-key-1234567890');
    usersServiceMock.getOnlyUser.mockResolvedValue(fakeUser);

    const user = await service.validateKey('static-ai-key-1234567890');
    expect(user).toBe(fakeUser);
    expect(apiKeyModelMock.findOne).not.toHaveBeenCalled();
  });

  it('validateKey should look up DB key by hash and touch lastUsedAt', async () => {
    const userId = randomObjectId();
    const keyId = randomObjectId();
    const fakeUser = { _id: userId, username: 'admin' };
    apiKeyModelMock.findOne().lean().exec.mockResolvedValue({ _id: keyId, userId });
    usersServiceMock.findById.mockResolvedValue(fakeUser);

    const user = await service.validateKey('shelf_somevalidkey');
    expect(user).toBe(fakeUser);
    expect(apiKeyModelMock.updateOne).toHaveBeenCalledWith(
      { _id: keyId },
      { $set: { lastUsedAt: expect.any(Date) } }
    );
  });

  it('remove should throw NotFoundException when key does not exist', async () => {
    apiKeyModelMock.findOneAndDelete().lean().exec.mockResolvedValue(null);
    await expect(service.remove(randomObjectId(), randomObjectId())).rejects.toThrow(NotFoundException);
  });
});
