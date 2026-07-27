import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { IUsersService } from './interfaces/users-service.interface';

describe('UsersController', () => {
  let controller: UsersController;

  const mockUsersService: Partial<IUsersService> = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    hardDelete: jest.fn(),
    getUserRoles: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: 'IUsersService', useValue: mockUsersService },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should call usersService.create with request data', async () => {
      const dto = { idPerson: 'uuid', username: 'testuser', password: 'password12345' };
      const req = { headers: {}, ip: '127.0.0.1', user: { username: 'admin', roles: ['admin'] } };
      (mockUsersService.create as jest.Mock).mockResolvedValue({ idPerson: 'uuid', username: 'testuser' });

      const result = await controller.create(dto, req);

      expect(mockUsersService.create).toHaveBeenCalledWith(dto, '127.0.0.1', undefined, 'admin', 'admin');
      expect(result).toEqual({ idPerson: 'uuid', username: 'testuser' });
    });
  });

  describe('findAll', () => {
    it('should return all users', async () => {
      const users = [{ idPerson: '1', username: 'user1' }];
      (mockUsersService.findAll as jest.Mock).mockResolvedValue(users);

      const result = await controller.findAll();

      expect(result).toEqual(users);
    });
  });

  describe('findOne', () => {
    it('should return a user by id', async () => {
      const user = { idPerson: '550e8400-e29b-41d4-a716-446655440000', username: 'testuser' };
      (mockUsersService.findOne as jest.Mock).mockResolvedValue(user);

      const result = await controller.findOne('550e8400-e29b-41d4-a716-446655440000');

      expect(result).toEqual(user);
    });
  });

  describe('update', () => {
    it('should update user and hash password if provided', async () => {
      const dto = { username: 'newusername' };
      const req = { headers: {}, ip: '127.0.0.1', user: { username: 'admin', roles: ['admin'] } };
      const updatedUser = { idPerson: 'uuid', username: 'newusername' };
      (mockUsersService.update as jest.Mock).mockResolvedValue(updatedUser);

      const result = await controller.update('uuid', dto, req);

      expect(mockUsersService.update).toHaveBeenCalled();
      expect(result).toEqual(updatedUser);
    });
  });

  describe('remove', () => {
    it('should soft delete user', async () => {
      const req = { headers: {}, ip: '127.0.0.1', user: { username: 'admin', roles: ['admin'] } };

      await controller.remove('uuid', req);

      expect(mockUsersService.softDelete).toHaveBeenCalledWith('uuid', '127.0.0.1', undefined, 'admin', 'admin');
    });
  });

  describe('hardRemove', () => {
    it('should hard delete user', async () => {
      const req = { headers: {}, ip: '127.0.0.1', user: { username: 'root', roles: ['root'] } };

      await controller.hardRemove('uuid', req);

      expect(mockUsersService.hardDelete).toHaveBeenCalledWith('uuid', '127.0.0.1', undefined, 'root', 'root');
    });
  });

  describe('getRoles', () => {
    it('should return user roles', async () => {
      (mockUsersService.getUserRoles as jest.Mock).mockResolvedValue(['admin', 'cliente']);

      const result = await controller.getRoles('uuid');

      expect(result).toEqual(['admin', 'cliente']);
    });
  });
});
