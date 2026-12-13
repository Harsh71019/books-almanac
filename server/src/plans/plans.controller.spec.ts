import { Test, TestingModule } from '@nestjs/testing';
import { randomObjectId } from '../../test/helpers/factories';
import { PlansController } from './plans.controller';
import { PlansService } from './plans.service';

describe('PlansController', () => {
  let controller: PlansController;
  let plansServiceMock: any;
  const user = { _id: { toString: () => randomObjectId() } } as any;

  beforeEach(async () => {
    plansServiceMock = {
      listPlans: jest.fn(),
      getPlan: jest.fn(),
      upsertPlan: jest.fn(),
      addItem: jest.fn(),
      updateItem: jest.fn(),
      removeItem: jest.fn()
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlansController],
      providers: [{ provide: PlansService, useValue: plansServiceMock }]
    }).compile();

    controller = module.get<PlansController>(PlansController);
  });

  it('should delegate all endpoints to plansService', async () => {
    const itemId = randomObjectId();
    await controller.list();
    await controller.get({ year: 2026 }, user);
    await controller.upsert({ year: 2026 }, { targetBooks: 24, theme: 'Systems' }, user);
    await controller.addItem({ year: 2026 }, { title: 'DDIA', authors: ['Martin Kleppmann'], genres: [], bucket: 'must_read', status: 'planned' }, user);
    await controller.updateItem({ year: 2026, itemId }, { status: 'reading', currentPage: 45 }, user);
    await controller.removeItem({ year: 2026, itemId }, user);

    expect(plansServiceMock.listPlans).toHaveBeenCalled();
    expect(plansServiceMock.getPlan).toHaveBeenCalledWith(2026, user);
    expect(plansServiceMock.upsertPlan).toHaveBeenCalledWith(2026, { targetBooks: 24, theme: 'Systems' }, user);
    expect(plansServiceMock.addItem).toHaveBeenCalled();
    expect(plansServiceMock.updateItem).toHaveBeenCalledWith(2026, itemId, { status: 'reading', currentPage: 45 }, user);
    expect(plansServiceMock.removeItem).toHaveBeenCalledWith(2026, itemId, user);
  });
});
