import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  AddPlanItem,
  normaliseGenre,
  PlanItemStatus,
  UpdatePlanItem,
  UpsertYearPlan
} from '@reading-almanac/shared';
import { Book, BookDocument } from '../books/book.schema';
import { BooksService } from '../books/books.service';
import { startOfNextYear, startOfYear } from '../common/utils/date';
import { CoverCacheService } from '../uploads/cover-cache.service';
import { UserDocument } from '../users/user.schema';
import { UsersService } from '../users/users.service';
import { PlanItem, YearPlan, YearPlanDocument } from './plan.schema';

function mapBookStatusToPlan(status: Book['status'] | undefined): PlanItemStatus {
  if (status === 'read') return 'read';
  if (status === 'reading') return 'reading';
  return 'planned';
}

function mapPlanStatusToBook(status: PlanItemStatus): Book['status'] {
  if (status === 'read') return 'read';
  if (status === 'reading') return 'reading';
  return 'want_to_read';
}

@Injectable()
export class PlansService {
  private readonly logger = new Logger(PlansService.name);

  constructor(
    @InjectModel(YearPlan.name) private readonly planModel: Model<YearPlanDocument>,
    @InjectModel(Book.name) private readonly bookModel: Model<BookDocument>,
    private readonly booksService: BooksService,
    private readonly coverCacheService: CoverCacheService,
    private readonly usersService: UsersService
  ) {}

  async listPlans() {
    const plans = await this.planModel.find().sort({ year: -1 }).lean().exec();
    return plans.map((p) => {
      const items = p.items ?? [];
      return {
        year: p.year,
        targetBooks: p.targetBooks,
        theme: p.theme ?? null,
        itemCount: items.length,
        completedCount: items.filter((i) => i.status === 'read').length
      };
    });
  }

  async getPlan(year: number, user: UserDocument) {
    const plan = await this.planModel.findOne({ year }).lean().exec();
    const defaultTarget = user.settings?.yearlyGoal ?? 30;
    if (!plan) {
      return this.buildPlanResponse(year, defaultTarget, null, []);
    }
    return this.buildPlanResponse(year, plan.targetBooks, plan.theme ?? null, plan.items ?? []);
  }

  async upsertPlan(year: number, dto: UpsertYearPlan, user: UserDocument) {
    let plan = await this.planModel.findOne({ year }).exec();
    if (!plan) {
      plan = new this.planModel({
        year,
        targetBooks: dto.targetBooks ?? user.settings?.yearlyGoal ?? 30,
        theme: dto.theme ?? null,
        items: []
      });
    } else {
      if (dto.targetBooks !== undefined) plan.targetBooks = dto.targetBooks;
      if (dto.theme !== undefined) plan.theme = dto.theme;
    }

    if (dto.items !== undefined) {
      const resolved: PlanItem[] = [];
      for (const itemDto of dto.items) {
        resolved.push(await this.resolveNewItem(year, itemDto));
      }
      plan.items = resolved;
    }

    await plan.save();

    if (dto.targetBooks !== undefined && year === new Date().getUTCFullYear()) {
      await this.usersService.updateSettings(user._id.toString(), {
        yearlyGoal: dto.targetBooks,
        theme: user.settings?.theme ?? 'night'
      });
    }

    return this.getPlan(year, user);
  }

  async addItem(year: number, dto: AddPlanItem, user: UserDocument) {
    let plan = await this.planModel.findOne({ year }).exec();
    if (!plan) {
      plan = new this.planModel({
        year,
        targetBooks: user.settings?.yearlyGoal ?? 30,
        theme: null,
        items: []
      });
    }

    if (dto.bookId) {
      const existing = plan.items.find((i) => i.bookId && i.bookId.toString() === dto.bookId);
      if (existing) {
        existing.bucket = dto.bucket;
        if (dto.note !== undefined) existing.note = dto.note;
        if (dto.recommendedBy !== undefined) existing.recommendedBy = dto.recommendedBy;
        await plan.save();
        return this.getPlan(year, user);
      }
    }

    const item = await this.resolveNewItem(year, dto);
    plan.items.push(item);
    await plan.save();

    return this.getPlan(year, user);
  }

  async updateItem(year: number, itemId: string, dto: UpdatePlanItem, user: UserDocument) {
    const plan = await this.planModel.findOne({ year }).exec();
    if (!plan) throw new NotFoundException('Year plan not found');

    const item = plan.items.find((i) => i._id.toString() === itemId);
    if (!item) throw new NotFoundException('Plan item not found');

    let linkedBook: BookDocument | null = null;
    if (item.bookId) {
      linkedBook = await this.bookModel.findById(item.bookId).exec();
    }

    const effectivePageCount =
      dto.pageCount !== undefined ? dto.pageCount : (linkedBook?.pageCount ?? item.pageCount ?? null);
    let nextStatus = dto.status ?? (linkedBook ? mapBookStatusToPlan(linkedBook.status) : item.status);
    let nextCurrentPage =
      dto.currentPage !== undefined
        ? dto.currentPage
        : (linkedBook?.currentPage ?? item.currentPage ?? null);

    if (nextCurrentPage != null && effectivePageCount != null && nextCurrentPage > effectivePageCount) {
      throw new BadRequestException('currentPage cannot exceed pageCount');
    }

    if (dto.status === 'read' && dto.currentPage === undefined && effectivePageCount != null) {
      nextCurrentPage = effectivePageCount;
    } else if (
      dto.currentPage != null &&
      dto.currentPage > 0 &&
      dto.status === undefined &&
      nextStatus === 'planned'
    ) {
      nextStatus = 'reading';
    }

    if (dto.bucket !== undefined) item.bucket = dto.bucket;
    if (dto.note !== undefined) item.note = dto.note;
    if (dto.recommendedBy !== undefined) item.recommendedBy = dto.recommendedBy;
    if (dto.pageCount !== undefined) item.pageCount = dto.pageCount;
    item.status = nextStatus;
    item.currentPage = nextCurrentPage;

    const shouldSyncToBook =
      Boolean(linkedBook) ||
      nextStatus !== 'planned' ||
      (nextCurrentPage != null && nextCurrentPage > 0) ||
      dto.rating !== undefined;

    if (shouldSyncToBook) {
      const bookStatus = mapPlanStatusToBook(nextStatus);
      const finishedDateForYear =
        year === new Date().getUTCFullYear()
          ? new Date().toISOString().slice(0, 10)
          : `${year}-12-31`;

      if (linkedBook) {
        const bookPatch: Record<string, unknown> = {
          status: bookStatus,
          currentPage: nextCurrentPage,
          ...(dto.pageCount !== undefined ? { pageCount: dto.pageCount } : {}),
          ...(dto.rating !== undefined ? { rating: dto.rating } : {})
        };
        if (bookStatus === 'read' && !linkedBook.finishedAt) {
          bookPatch.finishedAt = finishedDateForYear;
        }
        if (bookStatus === 'reading' && !linkedBook.startedAt) {
          bookPatch.startedAt = new Date().toISOString().slice(0, 10);
        }
        await this.booksService.update(linkedBook._id.toString(), bookPatch);
      } else {
        const created = await this.booksService.create({
          title: item.title,
          authors: item.authors ?? [],
          coverUrl: item.coverUrl ?? null,
          isbn13: item.isbn13 ?? null,
          publishedYear: item.publishedYear ?? null,
          genres: item.genres ?? [],
          pageCount: effectivePageCount,
          currentPage: nextCurrentPage,
          format: 'physical',
          status: bookStatus,
          rating: dto.rating ?? null,
          favorite: false,
          startedAt: bookStatus === 'reading' ? new Date().toISOString().slice(0, 10) : null,
          finishedAt: bookStatus === 'read' ? finishedDateForYear : null,
          source: 'manual'
        });
        item.bookId = new Types.ObjectId(created.id);
      }
    }

    await plan.save();
    return this.getPlan(year, user);
  }

  async removeItem(year: number, itemId: string, user: UserDocument) {
    const plan = await this.planModel.findOne({ year }).exec();
    if (!plan) throw new NotFoundException('Year plan not found');

    const before = plan.items.length;
    plan.items = plan.items.filter((i) => i._id.toString() !== itemId);
    if (plan.items.length === before) {
      throw new NotFoundException('Plan item not found');
    }

    await plan.save();
    return this.getPlan(year, user);
  }

  private async resolveNewItem(year: number, dto: AddPlanItem): Promise<PlanItem> {
    if (dto.bookId) {
      const book = await this.booksService.findOne(dto.bookId);
      const itemStatus = mapBookStatusToPlan(book.status);
      return {
        _id: new Types.ObjectId(),
        bookId: new Types.ObjectId(book.id),
        title: book.title ?? dto.title ?? 'Untitled',
        authors: book.authors ?? [],
        coverUrl: book.coverUrl ?? null,
        isbn13: book.isbn13 ?? null,
        publishedYear: book.publishedYear ?? null,
        genres: book.genres ?? [],
        pageCount: book.pageCount ?? null,
        currentPage: book.currentPage ?? null,
        bucket: dto.bucket ?? 'must_read',
        status: itemStatus,
        note: dto.note ?? null,
        recommendedBy: dto.recommendedBy ?? null
      };
    }

    const genres = (dto.genres ?? []).map(normaliseGenre);
    let coverUrl = dto.coverUrl ?? null;
    if (coverUrl) {
      try {
        coverUrl = await this.coverCacheService.cacheExternalCover(coverUrl);
      } catch (error) {
        this.logger.warn({ error, coverUrl }, 'Cover caching failed for plan item, using original URL');
      }
    }

    const status =
      dto.currentPage != null && dto.currentPage > 0 && dto.status === 'planned'
        ? 'reading'
        : (dto.status ?? 'planned');

    let bookId: Types.ObjectId | null = null;
    if (status !== 'planned' || (dto.currentPage != null && dto.currentPage > 0)) {
      const bookStatus = mapPlanStatusToBook(status);
      const finishedDateForYear =
        year === new Date().getUTCFullYear()
          ? new Date().toISOString().slice(0, 10)
          : `${year}-12-31`;
      const created = await this.booksService.create({
        title: dto.title!,
        authors: dto.authors ?? [],
        coverUrl,
        isbn13: dto.isbn13 ?? null,
        publishedYear: dto.publishedYear ?? null,
        genres,
        pageCount: dto.pageCount ?? null,
        currentPage: dto.currentPage ?? null,
        format: 'physical',
        status: bookStatus,
        favorite: false,
        startedAt: bookStatus === 'reading' ? new Date().toISOString().slice(0, 10) : null,
        finishedAt: bookStatus === 'read' ? finishedDateForYear : null,
        source: 'manual'
      });
      bookId = new Types.ObjectId(created.id);
    }

    return {
      _id: new Types.ObjectId(),
      bookId,
      title: dto.title!,
      authors: dto.authors ?? [],
      coverUrl,
      isbn13: dto.isbn13 ?? null,
      publishedYear: dto.publishedYear ?? null,
      genres,
      pageCount: dto.pageCount ?? null,
      currentPage: dto.currentPage ?? null,
      bucket: dto.bucket ?? 'must_read',
      status,
      note: dto.note ?? null,
      recommendedBy: dto.recommendedBy ?? null
    };
  }

  private async buildPlanResponse(
    year: number,
    targetBooks: number,
    theme: string | null,
    rawItems: PlanItem[]
  ) {
    const bookIds = rawItems
      .map((i) => i.bookId)
      .filter((id): id is Types.ObjectId => Boolean(id));

    const [linkedBooks, booksReadInYear] = await Promise.all([
      bookIds.length > 0
        ? this.bookModel.find({ _id: { $in: bookIds } }).lean().exec()
        : Promise.resolve([]),
      this.bookModel
        .countDocuments({
          status: 'read',
          finishedAt: { $gte: startOfYear(year), $lt: startOfNextYear(year) }
        })
        .exec()
    ]);

    const bookMap = new Map(linkedBooks.map((b) => [b._id.toString(), b]));

    const items = rawItems.map((item) => {
      const linked = item.bookId ? bookMap.get(item.bookId.toString()) : undefined;
      const status = linked ? mapBookStatusToPlan(linked.status) : item.status;
      const pageCount = linked ? (linked.pageCount ?? null) : (item.pageCount ?? null);
      const currentPage = linked ? (linked.currentPage ?? null) : (item.currentPage ?? null);
      const pct =
        status === 'read'
          ? 100
          : pageCount && currentPage != null
            ? Math.min(100, Math.round((currentPage / pageCount) * 100))
            : 0;

      return {
        id: item._id.toString(),
        bookId: linked ? linked._id.toString() : null,
        title: linked ? linked.title : item.title,
        authors: linked ? (linked.authors ?? []) : (item.authors ?? []),
        coverUrl: linked ? (linked.coverUrl ?? null) : (item.coverUrl ?? null),
        isbn13: linked ? (linked.isbn13 ?? null) : (item.isbn13 ?? null),
        publishedYear: linked ? (linked.publishedYear ?? null) : (item.publishedYear ?? null),
        genres: linked ? (linked.genres ?? []) : (item.genres ?? []),
        pageCount,
        currentPage,
        rating: linked ? (linked.rating ?? null) : null,
        bucket: item.bucket,
        status,
        pct,
        note: item.note ?? null,
        recommendedBy: item.recommendedBy ?? null
      };
    });

    const completedCount = items.filter((i) => i.status === 'read').length;
    const totalPagesPlanned = items.reduce((s, i) => s + (i.pageCount ?? 0), 0);
    const pagesReadInPlan = items.reduce((s, i) => {
      if (i.status === 'read') return s + (i.pageCount ?? i.currentPage ?? 0);
      return s + (i.currentPage ?? 0);
    }, 0);

    return {
      year,
      targetBooks,
      theme,
      items,
      summary: {
        targetBooks,
        totalItems: items.length,
        mustReadCount: items.filter((i) => i.bucket === 'must_read').length,
        recommendedCount: items.filter((i) => i.bucket === 'recommended').length,
        plannedCount: items.filter((i) => i.status === 'planned').length,
        readingCount: items.filter((i) => i.status === 'reading').length,
        completedCount,
        booksReadInYear,
        totalPagesPlanned,
        pagesReadInPlan,
        pct: targetBooks > 0 ? Math.min(100, Math.round((completedCount / targetBooks) * 100)) : 0
      }
    };
  }
}
