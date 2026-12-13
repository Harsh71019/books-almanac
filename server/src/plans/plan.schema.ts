import { HydratedDocument, Types } from 'mongoose';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { PlanBucket, PlanItemStatus } from '@reading-almanac/shared';

@Schema({ timestamps: true })
export class PlanItem {
  _id: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Book', default: null })
  bookId: Types.ObjectId | null;

  @Prop({ type: String, required: true, trim: true })
  title: string;

  @Prop({ type: [String], default: [] })
  authors: string[];

  @Prop({ type: String, default: null })
  coverUrl: string | null;

  @Prop({ type: String, default: null })
  isbn13: string | null;

  @Prop({ type: Number, default: null })
  publishedYear: number | null;

  @Prop({ type: [String], default: [] })
  genres: string[];

  @Prop({ type: Number, default: null, min: 1 })
  pageCount: number | null;

  @Prop({ type: Number, default: null, min: 0 })
  currentPage: number | null;

  @Prop({ type: String, enum: ['must_read', 'recommended'], default: 'must_read' })
  bucket: PlanBucket;

  @Prop({ type: String, enum: ['planned', 'reading', 'read'], default: 'planned' })
  status: PlanItemStatus;

  @Prop({ type: String, default: null })
  note: string | null;

  @Prop({ type: String, default: null })
  recommendedBy: string | null;
}

export const PlanItemSchema = SchemaFactory.createForClass(PlanItem);

export type YearPlanDocument = HydratedDocument<YearPlan>;

@Schema({ timestamps: true, collection: 'year_plans' })
export class YearPlan {
  @Prop({ type: Number, required: true, unique: true })
  year: number;

  @Prop({ type: Number, required: true, min: 1, max: 500, default: 30 })
  targetBooks: number;

  @Prop({ type: String, trim: true, default: null })
  theme: string | null;

  @Prop({ type: [PlanItemSchema], default: [] })
  items: PlanItem[];
}

export const YearPlanSchema = SchemaFactory.createForClass(YearPlan);
