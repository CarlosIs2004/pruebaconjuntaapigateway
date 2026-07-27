import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';

import { UsersService } from '../../users/users.service';
import { User } from '../../users/entities/user.entity';
import { UserRole } from '../../user-role/entities/user-role.entity';
import { PersonsService } from '../../persons/persons.service';
import { Person } from '../../persons/entities/person.entity';
import { EventPublisher } from '../event-publisher.service';
import { RolesService } from '../../roles/roles.service';
import { Role } from '../../roles/entities/role.entity';

jest.mock('bcrypt');

describe('UsersService Integration (Mocked Repositories)', () => {
  let usersService: UsersService;

  const mockUserRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    remove: jest.fn(),
  };

  const mockUserRoleRepo = {
    find: jest.fn(),
    delete: jest.fn(),
  };

  const mockPersonRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };

  const mockRoleRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };

  const mockEventPublisher = {
    publish: jest.fn(),
  };

  const mockDataSource = {
    query: jest.fn(),
    createQueryRunner: jest.fn(),
    getRepository: jest.fn(),
  };

  async function createTestingModule() {
    return Test.createTestingModule({
      providers: [
        UsersService,
        PersonsService,
        RolesService,
        { provide: DataSource, useValue: mockDataSource },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: getRepositoryToken(UserRole), useValue: mockUserRoleRepo },
        { provide: getRepositoryToken(Person), useValue: mockPersonRepo },
        { provide: getRepositoryToken(Role), useValue: mockRoleRepo },
        { provide: EventPublisher, useValue: mockEventPublisher },
        { provide: 'IUsersService', useExisting: UsersService },
        { provide: 'IPersonsService', useExisting: PersonsService },
        { provide: 'IRolesService', useExisting: RolesService },
      ],
    }).compile();
  }

  beforeAll(async () => {
    (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed_password');
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    const module = await createTestingModule();
    usersService = module.get<UsersService>(UsersService);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const userId = '550e8400-e29b-41d4-a716-446655440000';

  function createMockUser(overrides: Partial<User> = {}): User {
    return {
      idPerson: userId,
      username: 'juanperez',
      passwordHash: 'hashed_password',
      active: true,
      person: {} as any,
      userRoles: [],
      lastLogin: undefined,
      createdAt: new Date('2026-07-27T06:04:38.556Z'),
      updatedAt: new Date('2026-07-27T06:04:38.556Z'),
      ...overrides,
    } as User;
  }

  it('create -> find -> softDelete cycle', async () => {
    const mockUser = createMockUser();
    mockUserRepo.findOne.mockResolvedValue(null);
    mockUserRepo.create.mockReturnValue(mockUser);
    mockUserRepo.save.mockResolvedValue(mockUser);

    const created = await usersService.create({
      idPerson: userId,
      username: 'juanperez',
      password: 'password12345',
    });
    expect(created).toEqual(mockUser);

    mockUserRepo.findOne.mockResolvedValueOnce(mockUser);
    const found = await usersService.findOne(userId);
    expect(found).toEqual(mockUser);

    mockUserRepo.findOne.mockResolvedValue(mockUser);
    mockUserRepo.save.mockResolvedValue(createMockUser({ active: false }));
    await usersService.softDelete(userId);
    expect(mockUserRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ active: false }),
    );
  });

  it('validateUser accepts valid credentials', async () => {
    const mockUser = createMockUser();
    mockUserRepo.findOne.mockResolvedValue(mockUser);

    const valid = await usersService.validateUser('juanperez', 'password12345');

    expect(valid).toEqual(mockUser);
  });

  it('validateUser rejects inactive user', async () => {
    mockUserRepo.findOne.mockResolvedValue(createMockUser({ active: false }));

    const result = await usersService.validateUser('inactive', 'password12345');

    expect(result).toBeNull();
  });

  it('validateUser rejects wrong password', async () => {
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);
    mockUserRepo.findOne.mockResolvedValue(createMockUser());

    const result = await usersService.validateUser('juanperez', 'wrong');

    expect(result).toBeNull();
  });
});
