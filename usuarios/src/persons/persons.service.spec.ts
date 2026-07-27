import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { PersonsService } from './persons.service';
import { Person } from './entities/person.entity';
import { IUsersService } from '../users/interfaces/users-service.interface';
import { EventPublisher } from '../common/event-publisher.service';

jest.mock('bcrypt');

describe('PersonsService', () => {
  let service: PersonsService;
  let personsRepository: Repository<Person>;

  const mockPerson: Person = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    firstName: 'John',
    lastName: 'Doe',
    dni: '1234567890',
    email: 'john@test.com',
    phone: '0999123456',
    nationality: 'Ecuatoriana',
    address: 'Quito',
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Person;

  const mockRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };

  const mockUsersService: Partial<IUsersService> = {
    update: jest.fn(),
    softDelete: jest.fn(),
    hardDelete: jest.fn(),
  };

  const mockEventPublisher = {
    publish: jest.fn(),
  };

  const mockDataSource = {
    query: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PersonsService,
        { provide: getRepositoryToken(Person), useValue: mockRepository },
        { provide: 'IUsersService', useValue: mockUsersService },
        { provide: EventPublisher, useValue: mockEventPublisher },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<PersonsService>(PersonsService);
    personsRepository = module.get(getRepositoryToken(Person));

    jest.clearAllMocks();
    (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed_password');
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return all persons with user relations', async () => {
      mockRepository.find.mockResolvedValue([mockPerson]);

      const result = await service.findAll();

      expect(result).toEqual([mockPerson]);
      expect(mockRepository.find).toHaveBeenCalledWith({ relations: { user: true } });
    });
  });

  describe('findOne', () => {
    it('should return a person when found', async () => {
      mockRepository.findOne.mockResolvedValue(mockPerson);

      const result = await service.findOne(mockPerson.id);

      expect(result).toEqual(mockPerson);
    });

    it('should throw NotFoundException when person not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('createOnlyPerson', () => {
    const createDto = {
      firstName: 'Jane',
      lastName: 'Smith',
      dni: '0987654321',
      email: 'jane@test.com',
      phone: '0999111111',
      nationality: 'Ecuatoriana',
      address: 'Guayaquil',
    };

    it('should create a new person', async () => {
      mockRepository.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockPerson);
      mockRepository.create.mockReturnValue(mockPerson);
      mockRepository.save.mockResolvedValue({ ...mockPerson, id: mockPerson.id });

      const result = await service.createOnlyPerson(createDto, '127.0.0.1');

      expect(result).toEqual(mockPerson);
      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'CREATE', entidad: 'PERSONA' }),
      );
    });

    it('should throw ConflictException when person with DNI/email exists and is active', async () => {
      mockRepository.findOne.mockResolvedValue({ ...mockPerson, active: true });

      await expect(service.createOnlyPerson(createDto)).rejects.toThrow(ConflictException);
    });

    it('should reactivate inactive person with same DNI/email', async () => {
      const inactivePerson = { ...mockPerson, active: false };
      mockRepository.findOne
        .mockResolvedValueOnce(inactivePerson)
        .mockResolvedValueOnce({ ...inactivePerson, ...createDto, active: true });
      mockRepository.save.mockResolvedValue({ ...inactivePerson, ...createDto, active: true });

      const result = await service.createOnlyPerson(createDto);

      expect(result).toBeDefined();
      expect(mockEventPublisher.publish).toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should update person firstName', async () => {
      mockRepository.findOne.mockResolvedValue(mockPerson);
      mockRepository.save.mockResolvedValue({ ...mockPerson, firstName: 'Johnny' });

      const result = await service.update(mockPerson.id, { firstName: 'Johnny' });

      expect(result.firstName).toBe('Johnny');
      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'UPDATE', entidad: 'PERSONA' }),
      );
    });

    it('should throw ConflictException when deactivating person with active assignment', async () => {
      mockRepository.findOne.mockResolvedValue(mockPerson);
      mockDataSource.query.mockResolvedValue([{ count: 1 }]);

      await expect(
        service.update(mockPerson.id, { active: false }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('softDelete', () => {
    it('should soft delete person and user', async () => {
      mockRepository.findOne.mockResolvedValue(mockPerson);
      mockRepository.save.mockResolvedValue({ ...mockPerson, active: false });
      mockDataSource.query.mockResolvedValue([{ count: 0 }]);

      await service.softDelete(mockPerson.id);

      expect(mockRepository.save).toHaveBeenCalledWith(expect.objectContaining({ active: false }));
      expect(mockUsersService.softDelete).toHaveBeenCalledWith(mockPerson.id);
    });
  });

  describe('hardDelete', () => {
    it('should permanently delete person and user', async () => {
      mockRepository.findOne.mockResolvedValue(mockPerson);
      mockDataSource.query.mockResolvedValue([{ count: 0 }]);

      await service.hardDelete(mockPerson.id);

      expect(mockUsersService.hardDelete).toHaveBeenCalledWith(mockPerson.id);
      expect(mockRepository.remove).toHaveBeenCalledWith(mockPerson);
    });
  });
});
