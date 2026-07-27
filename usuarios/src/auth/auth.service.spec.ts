import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource, QueryRunner } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { IUsersService } from '../users/interfaces/users-service.interface';
import { EventPublisher } from '../common/event-publisher.service';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let jwtService: JwtService;
  let dataSource: DataSource;

  const mockUsersService: Partial<IUsersService> = {
    validateUser: jest.fn(),
  };

  let signAsyncMock: jest.Mock;
  let verifyAsyncMock: jest.Mock;

  const mockEventPublisher = {
    publish: jest.fn(),
  };

  const mockQueryRunner: Partial<QueryRunner> = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: {
      getRepository: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
      findOne: jest.fn(),
    } as any,
  };

  const mockDataSource = {
    createQueryRunner: jest.fn(() => mockQueryRunner),
    getRepository: jest.fn(),
  };

  beforeAll(() => {
    process.env.REFRESH_JWT_SECRET = 'test_refresh_secret';
  });

  beforeEach(async () => {
    signAsyncMock = jest.fn();
    verifyAsyncMock = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: 'IUsersService', useValue: mockUsersService },
        {
          provide: JwtService,
          useValue: { signAsync: signAsyncMock, verifyAsync: verifyAsyncMock },
        },
        { provide: DataSource, useValue: mockDataSource },
        { provide: EventPublisher, useValue: mockEventPublisher },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jwtService = module.get(JwtService);
    dataSource = module.get(DataSource);

    jest.clearAllMocks();
    (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed_password');
  });

  describe('login', () => {
    it('should return tokens when credentials are valid', async () => {
      const mockUser = {
        idPerson: 'uuid',
        username: 'testuser',
        passwordHash: 'hash',
        active: true,
      };
      (mockUsersService.validateUser as jest.Mock).mockResolvedValue(mockUser);
      (dataSource.getRepository as jest.Mock).mockReturnValue({
        update: jest.fn().mockResolvedValue(undefined),
        find: jest.fn().mockResolvedValue([]),
      });
      signAsyncMock
        .mockResolvedValueOnce('access_token_value')
        .mockResolvedValueOnce('refresh_token_value');

      const result = await service.login('testuser', 'password', '127.0.0.1');

      expect(result).toEqual({
        access_token: 'access_token_value',
        refresh_token: 'refresh_token_value',
      });
      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'LOGIN' }),
      );
    });

    it('should throw UnauthorizedException when credentials are invalid', async () => {
      (mockUsersService.validateUser as jest.Mock).mockResolvedValue(null);

      await expect(service.login('wrong', 'creds')).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('register', () => {
    const registerDto = {
      firstName: 'John',
      lastName: 'Doe',
      middleName: '',
      dni: '1234567890',
      email: 'john@test.com',
      phone: '0999123456',
      nationality: 'Ecuatoriana',
      address: 'Quito',
      username: 'johndoe',
      password: 'password12345',
    };

    it('should register a new user successfully', async () => {
      const mockPersonRepo = {
        findOne: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockReturnValue({ id: 'person-uuid', ...registerDto }),
        save: jest.fn().mockResolvedValue({ id: 'person-uuid', ...registerDto }),
      };
      const mockUserRepo = {
        findOne: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockReturnValue({ idPerson: 'person-uuid', username: registerDto.username }),
        save: jest.fn().mockResolvedValue({ idPerson: 'person-uuid', username: registerDto.username }),
      };
      const mockRoleRepo = {
        findOne: jest.fn().mockResolvedValue({ id: 'cliente-role-id', name: 'cliente' }),
        save: jest.fn(),
        create: jest.fn(),
      };
      const mockUserRoleRepo = {
        create: jest.fn().mockReturnValue({ idUser: 'person-uuid', idRole: 'cliente-role-id' }),
        save: jest.fn().mockResolvedValue({ id: 'ur-id' }),
      };

      (mockQueryRunner.manager.getRepository as jest.Mock)
        .mockReturnValueOnce(mockPersonRepo)
        .mockReturnValueOnce(mockUserRepo)
        .mockReturnValueOnce(mockRoleRepo)
        .mockReturnValueOnce(mockUserRoleRepo);

      signAsyncMock
        .mockResolvedValueOnce('access_reg_token')
        .mockResolvedValueOnce('refresh_reg_token');

      const result = await service.register(registerDto);

      expect(result.access_token).toBe('access_reg_token');
      expect(result.refresh_token).toBe('refresh_reg_token');
      expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
    });

    it('should throw ConflictException when username already exists', async () => {
      const dummyRepo = { findOne: jest.fn(), create: jest.fn(), save: jest.fn() };
      const conflictUserRepo = {
        findOne: jest.fn().mockResolvedValue({ idPerson: 'uuid', username: 'johndoe', active: true }),
      };
      (mockQueryRunner.manager.getRepository as jest.Mock)
        .mockReturnValueOnce(dummyRepo)
        .mockReturnValueOnce(conflictUserRepo)
        .mockReturnValueOnce(dummyRepo)
        .mockReturnValueOnce(dummyRepo);

      await expect(service.register(registerDto)).rejects.toThrow(ConflictException);
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });
  });

  describe('refreshToken', () => {
    it('should return new access token when refresh token is valid', async () => {
      verifyAsyncMock.mockResolvedValue({ sub: 'uuid', username: 'testuser' });
      signAsyncMock.mockResolvedValue('new_access_token_value');

      const result = await service.refreshToken('valid_refresh_token');

      expect(result.access_token).toBe('new_access_token_value');
    });

    it('should throw UnauthorizedException when refresh token is invalid', async () => {
      verifyAsyncMock.mockRejectedValue(new Error('Invalid token'));

      await expect(service.refreshToken('bad_token')).rejects.toThrow(UnauthorizedException);
    });
  });
});
