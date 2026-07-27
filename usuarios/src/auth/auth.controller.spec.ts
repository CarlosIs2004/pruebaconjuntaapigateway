import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;

  const mockAuthService = {
    login: jest.fn(),
    register: jest.fn(),
    refreshToken: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: mockAuthService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('login', () => {
    it('should call authService.login and return tokens', async () => {
      const dto = { username: 'testuser', password: 'password12345' };
      const req = { headers: {}, ip: '127.0.0.1' };
      const tokens = { access_token: 'access', refresh_token: 'refresh' };
      mockAuthService.login.mockResolvedValue(tokens);

      const result = await controller.login(dto, req);

      expect(result).toEqual(tokens);
      expect(mockAuthService.login).toHaveBeenCalledWith('testuser', 'password12345', '127.0.0.1', undefined);
    });
  });

  describe('register', () => {
    it('should call authService.register and return tokens', async () => {
      const dto = {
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
      const req = { headers: {}, ip: '10.0.0.1' };
      const tokens = { access_token: 'access', refresh_token: 'refresh' };
      mockAuthService.register.mockResolvedValue(tokens);

      const result = await controller.register(dto, req);

      expect(result).toEqual(tokens);
      expect(mockAuthService.register).toHaveBeenCalledWith(dto, '10.0.0.1', undefined);
    });
  });

  describe('refresh', () => {
    it('should return new access token', async () => {
      const dto = { refresh_token: 'old_refresh' };
      mockAuthService.refreshToken.mockResolvedValue({ access_token: 'new_access' });

      const result = await controller.refresh(dto);

      expect(result).toEqual({ access_token: 'new_access' });
    });
  });
});
