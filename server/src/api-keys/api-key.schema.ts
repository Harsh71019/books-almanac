import { HydratedDocument, Types } from 'mongoose';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

export type ApiKeyDocument = HydratedDocument<ApiKey>;

@Schema({ timestamps: true, collection: 'api_keys' })
export class ApiKey {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, required: true })
  keyPrefix: string;

  @Prop({ type: String, required: true, unique: true })
  keyHash: string;

  @Prop({ type: Date, default: null })
  lastUsedAt: Date | null;
}

export const ApiKeySchema = SchemaFactory.createForClass(ApiKey);
