import { Test, TestingModule } from '@nestjs/testing';
import { UserRoleController } from './user-role.controller';
import { IUserRoleService } from './interfaces/user-role-service.interface';

describe('UserRoleController', () => {
  let controller: UserRoleController;

  const mockUserRoleService: Partial<IUserRoleService> = {
    assignRole: jest.fn(),
    removeRole: jest.fn(),
    findRolesByUser: jest.fn(),
    findUsersByRole: jest.fn(),
    hardDelete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserRoleController],
      providers: [
        { provide: 'IUserRoleService', useValue: mockUserRoleService },
      ],
    }).compile();

    controller = module.get<UserRoleController>(UserRoleController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
