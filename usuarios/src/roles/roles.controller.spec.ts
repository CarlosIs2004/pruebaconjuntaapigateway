import { Test, TestingModule } from '@nestjs/testing';
import { RolesController } from './roles.controller';
import { IRolesService } from './interfaces/roles-service.interface';

describe('RolesController', () => {
  let controller: RolesController;

  const mockRolesService: Partial<IRolesService> = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    hardDelete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RolesController],
      providers: [
        { provide: 'IRolesService', useValue: mockRolesService },
      ],
    }).compile();

    controller = module.get<RolesController>(RolesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
