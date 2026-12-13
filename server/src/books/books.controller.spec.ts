import { Test, TestingModule } from '@nestjs/testing';
import { BooksController } from './books.controller';
import { BooksService } from './books.service';
import { buildBook } from '../../test/helpers/factories';

describe('BooksController', () => {
  let controller: BooksController;
  let booksServiceMock: any;

  beforeEach(async () => {
    booksServiceMock = {
      list: jest.fn(),
      create: jest.fn(),
      exportAll: jest.fn().mockResolvedValue({}),
      years: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn()
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BooksController],
      providers: [
        {
          provide: BooksService,
          useValue: booksServiceMock
        }
      ]
    }).compile();

    controller = module.get<BooksController>(BooksController);
  });

  it('list should delegate to booksService', async () => {
    const query = { page: 1, limit: 10, sort: 'recently_finished' as const };
    await controller.list(query);
    expect(booksServiceMock.list).toHaveBeenCalledWith(query);
  });

  it('create should delegate to booksService', async () => {
    const dto = buildBook() as any;
    await controller.create(dto);
    expect(booksServiceMock.create).toHaveBeenCalledWith(dto);
  });

  it('export should set headers and send data', async () => {
    const resMock = {
      setHeader: jest.fn(),
      send: jest.fn()
    } as any;

    await controller.export(resMock);
    expect(booksServiceMock.exportAll).toHaveBeenCalled();
    expect(resMock.send).toHaveBeenCalled();
  });

  it('years should delegate to booksService', () => {
    controller.years();
    expect(booksServiceMock.years).toHaveBeenCalled();
  });

  it('findOne should delegate to booksService', () => {
    controller.findOne({ id: '507f1f77bcf86cd799439011' });
    expect(booksServiceMock.findOne).toHaveBeenCalledWith('507f1f77bcf86cd799439011');
  });

  it('update should delegate to booksService', () => {
    controller.update({ id: '507f1f77bcf86cd799439011' }, { title: 'U' });
    expect(booksServiceMock.update).toHaveBeenCalledWith('507f1f77bcf86cd799439011', { title: 'U' });
  });

  it('remove should delegate to booksService', () => {
    controller.remove({ id: '507f1f77bcf86cd799439011' });
    expect(booksServiceMock.remove).toHaveBeenCalledWith('507f1f77bcf86cd799439011');
  });
});
