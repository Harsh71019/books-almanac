import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Model, Types } from 'mongoose';
import { ApiKey, ApiKeyDocument } from './api-key.schema';
import { UsersService } from '../users/users.service';
import { UserDocument } from '../users/user.schema';

@Injectable()
export class ApiKeysService {
  private readonly logger = new Logger(ApiKeysService.name);

  constructor(
    @InjectModel(ApiKey.name) private readonly apiKeyModel: Model<ApiKeyDocument>,
    private readonly usersService: UsersService,
    private readonly config: ConfigService
  ) {}

  async list(userId: string) {
    const keys = await this.apiKeyModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    return keys.map((k) => this.toResponse(k));
  }

  async create(userId: string, name: string) {
    const rawKey = `shelf_${randomBytes(32).toString('base64url')}`;
    const keyPrefix = rawKey.slice(0, 14);
    const keyHash = this.hashKey(rawKey);

    const created = await this.apiKeyModel.create({
      userId: new Types.ObjectId(userId),
      name,
      keyPrefix,
      keyHash,
      lastUsedAt: null
    });

    return {
      ...this.toResponse(created.toObject()),
      key: rawKey
    };
  }

  async remove(userId: string, id: string) {
    const deleted = await this.apiKeyModel
      .findOneAndDelete({ _id: id, userId: new Types.ObjectId(userId) })
      .lean()
      .exec();
    if (!deleted) throw new NotFoundException('API key not found');
    return { ok: true };
  }

  async validateKey(rawKey: string): Promise<UserDocument | null> {
    const envKey = this.config.get<string>('AI_API_KEY')?.trim();
    if (envKey) {
      const expected = createHash('sha256').update(envKey).digest();
      const actual = createHash('sha256').update(rawKey).digest();
      if (timingSafeEqual(expected, actual)) {
        return this.usersService.getOnlyUser();
      }
    }

    const keyHash = this.hashKey(rawKey);
    const record = await this.apiKeyModel.findOne({ keyHash }).lean().exec();
    if (!record) return null;

    const user = await this.usersService.findById(record.userId);
    if (!user) return null;

    void this.apiKeyModel
      .updateOne({ _id: record._id }, { $set: { lastUsedAt: new Date() } })
      .exec()
      .catch((err) => this.logger.warn({ err }, 'Failed to update API key lastUsedAt'));

    return user;
  }

  private hashKey(rawKey: string): string {
    return createHash('sha256').update(rawKey).digest('hex');
  }

  private toResponse(doc: Partial<ApiKey> & { _id?: unknown; createdAt?: Date }) {
    return {
      id: String(doc._id),
      name: doc.name ?? '',
      keyPrefix: doc.keyPrefix ?? '',
      lastUsedAt: doc.lastUsedAt ?? null,
      createdAt: doc.createdAt ?? null
    };
  }
}
