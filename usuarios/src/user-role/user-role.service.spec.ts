import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRoleService } from './user-role.service';
import { UserRole } from './entities/user-role.entity';
import { EventPublisher } from '../common/event-publisher.service';

describe('UserRoleService', () => {
  let service: UserRoleService;
  let userRoleRepository: Repository<UserRole>;
  let eventPublisher: EventPublisher;

  const mockUserRole: UserRole = {
    id: 'ur-1',
    idUser: 'user-uuid',
    idRole: 'role-uuid',
    active: true,
    user: {} as any,
    role: {} as any,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const mockEventPublisher = {
    publish: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserRoleService,
        { provide: getRepositoryToken(UserRole), useValue: mockRepository },
        { provide: EventPublisher, useValue: mockEventPublisher },
      ],
    }).compile();

    service = module.get<UserRoleService>(UserRoleService);
    userRoleRepository = module.get(getRepositoryToken(UserRole));
    eventPublisher = module.get(EventPublisher);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('assignRole', () => {
    const assignDto = { idUser: 'user-uuid', idRole: 'role-uuid' };

    it('should assign role when no existing assignment', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      mockRepository.create.mockReturnValue(mockUserRole);
      mockRepository.save.mockResolvedValue(mockUserRole);

      const result = await service.assignRole(assignDto);

      expect(result).toEqual(mockUserRole);
      expect(mockRepository.update).toHaveBeenCalledWith(
        { idUser: assignDto.idUser, active: true },
        { active: false },
      );
      expect(mockEventPublisher.publish).toHaveBeenCalled();
    });

    it('should reactivate existing inactive assignment', async () => {
      mockRepository.findOne.mockResolvedValue({ ...mockUserRole, active: false });
      mockRepository.save.mockResolvedValue({ ...mockUserRole, active: true });

      const result = await service.assignRole(assignDto);

      expect(result.active).toBe(true);
    });

    it('should deactivate previous active roles before assigning', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      mockRepository.create.mockReturnValue(mockUserRole);
      mockRepository.save.mockResolvedValue(mockUserRole);

      await service.assignRole(assignDto);

      expect(mockRepository.update).toHaveBeenCalledWith(
        { idUser: 'user-uuid', active: true },
        { active: false },
      );
    });
  });

  describe('removeRole', () => {
    it('should deactivate role assignment', async () => {
      mockRepository.findOne.mockResolvedValue(mockUserRole);
      mockRepository.save.mockResolvedValue({ ...mockUserRole, active: false });

      await service.removeRole('user-uuid', 'role-uuid');

      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'DELETE', entidad: 'ROL-USUARIOS' }),
      );
    });

    it('should throw NotFoundException when assignment not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.removeRole('user-uuid', 'role-uuid')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findRolesByUser', () => {
    it('should return active roles for user', async () => {
      mockRepository.find.mockResolvedValue([mockUserRole]);

      const result = await service.findRolesByUser('user-uuid');

      expect(result).toEqual([mockUserRole]);
      expect(mockRepository.find).toHaveBeenCalledWith({
        where: { idUser: 'user-uuid', active: true },
        relations: { role: true },
      });
    });
  });

  describe('findUsersByRole', () => {
    it('should return active users for role', async () => {
      mockRepository.find.mockResolvedValue([mockUserRole]);

      const result = await service.findUsersByRole('role-uuid');

      expect(result).toEqual([mockUserRole]);
    });
  });

  describe('hardDelete', () => {
    it('should permanently delete role assignment', async () => {
      mockRepository.findOne.mockResolvedValue(mockUserRole);

      await service.hardDelete('user-uuid', 'role-uuid');

      expect(mockRepository.remove).toHaveBeenCalledWith(mockUserRole);
      expect(mockEventPublisher.publish).toHaveBeenCalled();
    });

    it('should throw NotFoundException when not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.hardDelete('user-uuid', 'role-uuid')).rejects.toThrow(NotFoundException);
    });
  });
});
