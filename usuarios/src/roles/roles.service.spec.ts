import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RolesService } from './roles.service';
import { Role } from './entities/role.entity';
import { EventPublisher } from '../common/event-publisher.service';

describe('RolesService', () => {
  let service: RolesService;
  let rolesRepository: Repository<Role>;
  let eventPublisher: EventPublisher;

  const mockRole: Role = {
    id: 'role-id',
    name: 'admin',
    description: 'Administrator role',
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };

  const mockEventPublisher = {
    publish: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesService,
        { provide: getRepositoryToken(Role), useValue: mockRepository },
        { provide: EventPublisher, useValue: mockEventPublisher },
      ],
    }).compile();

    service = module.get<RolesService>(RolesService);
    rolesRepository = module.get(getRepositoryToken(Role));
    eventPublisher = module.get(EventPublisher);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const dto = { name: 'supervisor', description: 'Supervisor role' };

    it('should create a role successfully', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      mockRepository.create.mockReturnValue(mockRole);
      mockRepository.save.mockResolvedValue(mockRole);

      const result = await service.create(dto);

      expect(result).toEqual(mockRole);
      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'CREATE', entidad: 'ROL' }),
      );
    });

    it('should throw ConflictException when role name already exists', async () => {
      mockRepository.findOne.mockResolvedValue(mockRole);

      await expect(service.create(dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('should return all roles', async () => {
      mockRepository.find.mockResolvedValue([mockRole]);

      const result = await service.findAll();

      expect(result).toEqual([mockRole]);
    });
  });

  describe('findOne', () => {
    it('should return a role when found', async () => {
      mockRepository.findOne.mockResolvedValue(mockRole);

      const result = await service.findOne('role-id');

      expect(result).toEqual(mockRole);
    });

    it('should throw NotFoundException when role not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('bad-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update role description without checking name conflict', async () => {
      mockRepository.findOne.mockResolvedValue(mockRole);
      mockRepository.save.mockResolvedValue({ ...mockRole, description: 'Updated desc' });

      const result = await service.update('role-id', { description: 'Updated desc' });

      expect(result.description).toBe('Updated desc');
      expect(mockEventPublisher.publish).toHaveBeenCalled();
      expect(mockRepository.findOne).toHaveBeenCalledWith({ where: { id: 'role-id' } });
    });

    it('should throw ConflictException when updating to existing name used by another role', async () => {
      const existingWithSameName = { ...mockRole, id: 'other-id' };
      mockRepository.findOne
        .mockResolvedValueOnce(existingWithSameName);

      await expect(
        service.update('role-id', { name: 'admin' }),
      ).rejects.toThrow(ConflictException);

      expect(mockRepository.findOne).toHaveBeenCalledWith({ where: { name: 'admin' } });
    });

    it('should allow updating name when no conflict exists', async () => {
      mockRepository.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockRole);
      mockRepository.save.mockResolvedValue({ ...mockRole, name: 'new-name' });

      const result = await service.update('role-id', { name: 'new-name' });

      expect(result.name).toBe('new-name');
    });
  });

  describe('softDelete', () => {
    it('should deactivate role', async () => {
      mockRepository.findOne.mockResolvedValue(mockRole);
      mockRepository.save.mockResolvedValue({ ...mockRole, active: false });

      await service.softDelete('role-id');

      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'DELETE', entidad: 'ROL' }),
      );
    });
  });

  describe('hardDelete', () => {
    it('should permanently delete role', async () => {
      mockRepository.findOne.mockResolvedValue(mockRole);

      await service.hardDelete('role-id');

      expect(mockRepository.remove).toHaveBeenCalledWith(mockRole);
      expect(mockEventPublisher.publish).toHaveBeenCalled();
    });
  });
});
