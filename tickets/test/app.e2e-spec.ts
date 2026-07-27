import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('Tickets (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    await app.init();
  });

  describe('Health Check', () => {
    it('/ (GET) should return health status', () => {
      return request(app.getHttpServer())
        .get('/')
        .expect(200);
    });

    it('/ (GET) should return a string response', async () => {
      const res = await request(app.getHttpServer())
        .get('/')
        .expect(200);

      expect(typeof res.text).toBe('string');
      expect(res.text.length).toBeGreaterThan(0);
    });
  });

  afterAll(async () => {
    await app.close();
  });
});
