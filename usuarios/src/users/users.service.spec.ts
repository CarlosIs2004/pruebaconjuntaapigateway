import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { UserRole } from '../user-role/entities/user-role.entity';
import { EventPublisher } from '../common/event-publisher.service';

jest.mock('bcrypt');

describe('UsersService', () => {
  let service: UsersService;
  let usersRepository: Repository<User>;
  let userRoleRepository: Repository<UserRole>;
  let eventPublisher: EventPublisher;

  const mockUser: User = {
    idPerson: '550e8400-e29b-41d4-a716-446655440000',
    username: 'testuser',
    passwordHash: 'hashed_password',
    active: true,
    person: {} as any,
    userRoles: [],
    lastLogin: undefined,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockUserRole: UserRole = {
    id: '1',
    idUser: mockUser.idPerson,
    idRole: 'role-id',
    active: true,
    user: mockUser,
    role: { id: 'role-id', name: 'admin', description: 'Admin', active: true, createdAt: new Date(), updatedAt: new Date() },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    remove: jest.fn(),
  };

  const mockUserRoleRepository = {
    find: jest.fn(),
    delete: jest.fn(),
  };

  const mockEventPublisher = {
    publish: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: mockRepository },
        { provide: getRepositoryToken(UserRole), useValue: mockUserRoleRepository },
        { provide: EventPublisher, useValue: mockEventPublisher },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    usersRepository = module.get(getRepositoryToken(User));
    userRoleRepository = module.get(getRepositoryToken(UserRole));
    eventPublisher = module.get(EventPublisher);

    jest.clearAllMocks();
    (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed_password');
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createUserDto = {
      idPerson: '550e8400-e29b-41d4-a716-446655440000',
      username: 'newuser',
      password: 'password12345',
    };

    it('should create a new user successfully', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      mockRepository.create.mockReturnValue(mockUser);
      mockRepository.save.mockResolvedValue(mockUser);

      const result = await service.create(createUserDto, '127.0.0.1', '00:1A:2B:3C:4D:5E', 'admin', 'admin');

      expect(result).toEqual(mockUser);
      expect(mockRepository.create).toHaveBeenCalledWith({
        idPerson: createUserDto.idPerson,
        username: createUserDto.username,
        passwordHash: 'hashed_password',
      });
      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'CREATE', entidad: 'USUARIO' }),
      );
    });

    it('should throw ConflictException when username already exists and active', async () => {
      mockRepository.findOne.mockResolvedValue({ ...mockUser, active: true });

      await expect(service.create(createUserDto)).rejects.toThrow(ConflictException);
    });

    it('should reactivate an existing inactive user', async () => {
      const inactiveUser = { ...mockUser, active: false, idPerson: createUserDto.idPerson };
      mockRepository.findOne.mockResolvedValue(inactiveUser);
      mockRepository.save.mockResolvedValue({ ...inactiveUser, active: true, username: createUserDto.username });

      const result = await service.create(createUserDto);

      expect(result.active).toBe(true);
      expect(result.username).toBe(createUserDto.username);
    });
  });

  describe('findAll', () => {
    it('should return an array of users', async () => {
      mockRepository.find.mockResolvedValue([mockUser]);

      const result = await service.findAll();

      expect(result).toEqual([mockUser]);
      expect(mockRepository.find).toHaveBeenCalled();
    });

    it('should return empty array when no users exist', async () => {
      mockRepository.find.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
    });
  });

  describe('findOne', () => {
    it('should return a user when found', async () => {
      mockRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.findOne(mockUser.idPerson);

      expect(result).toEqual(mockUser);
    });

    it('should throw NotFoundException when user not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('validateUser', () => {
    it('should return user when credentials are valid', async () => {
      mockRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.validateUser('testuser', 'correct_password');

      expect(result).toEqual(mockUser);
      expect(bcrypt.compare).toHaveBeenCalledWith('correct_password', mockUser.passwordHash);
    });

    it('should return null when user not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      const result = await service.validateUser('unknown', 'password');

      expect(result).toBeNull();
    });

    it('should return null when password does not match', async () => {
      mockRepository.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      const result = await service.validateUser('testuser', 'wrong_password');

      expect(result).toBeNull();
    });

    it('should return null when user is inactive', async () => {
      mockRepository.findOne.mockResolvedValue({ ...mockUser, active: false });

      const result = await service.validateUser('testuser', 'password');

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update user fields successfully', async () => {
      mockRepository.findOne.mockResolvedValue(mockUser);
      mockRepository.save.mockResolvedValue({ ...mockUser, username: 'updateduser' });

      const result = await service.update(mockUser.idPerson, { username: 'updateduser' });

      expect(result.username).toBe('updateduser');
      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'UPDATE', entidad: 'USUARIO' }),
      );
    });

    it('should throw ConflictException when updating to existing username', async () => {
      mockRepository.findOne
        .mockResolvedValueOnce(mockUser)
        .mockResolvedValueOnce({ ...mockUser, idPerson: 'other-id', username: 'existing' });

      await expect(
        service.update(mockUser.idPerson, { username: 'existing' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('softDelete', () => {
    it('should deactivate user', async () => {
      mockRepository.findOne.mockResolvedValue(mockUser);
      mockRepository.save.mockResolvedValue({ ...mockUser, active: false });

      await service.softDelete(mockUser.idPerson);

      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'DELETE' }),
      );
    });

    it('should do nothing when user not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await service.softDelete('nonexistent');

      expect(mockEventPublisher.publish).not.toHaveBeenCalled();
    });
  });

  describe('hardDelete', () => {
    it('should permanently delete user', async () => {
      mockRepository.findOne.mockResolvedValue(mockUser);

      await service.hardDelete(mockUser.idPerson);

      expect(mockUserRoleRepository.delete).toHaveBeenCalledWith({ idUser: mockUser.idPerson });
      expect(mockRepository.remove).toHaveBeenCalledWith(mockUser);
      expect(mockEventPublisher.publish).toHaveBeenCalled();
    });
  });

  describe('getUserRoles', () => {
    it('should return user roles', async () => {
      mockUserRoleRepository.find.mockResolvedValue([mockUserRole]);

      const result = await service.getUserRoles(mockUser.idPerson);

      expect(result).toContain('admin');
    });

    it('should return default admin role when no roles found', async () => {
      mockUserRoleRepository.find.mockResolvedValue([]);

      const result = await service.getUserRoles(mockUser.idPerson);

      expect(result).toEqual(['admin']);
    });
  });
});
