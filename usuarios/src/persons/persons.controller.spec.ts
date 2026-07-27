import { Test, TestingModule } from '@nestjs/testing';
import { PersonsController } from './persons.controller';
import { CreatePersonUseCase } from './use-cases/create-person.usecase';
import { IPersonsService } from './interfaces/persons-service.interface';

describe('PersonsController', () => {
  let controller: PersonsController;

  const mockCreatePersonUseCase = {
    execute: jest.fn(),
  };

  const mockPersonsService: Partial<IPersonsService> = {
    createOnlyPerson: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    hardDelete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PersonsController],
      providers: [
        { provide: CreatePersonUseCase, useValue: mockCreatePersonUseCase },
        { provide: 'IPersonsService', useValue: mockPersonsService },
      ],
    }).compile();

    controller = module.get<PersonsController>(PersonsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
