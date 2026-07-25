import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));

  const config = new DocumentBuilder()
    .setTitle('Microservicio de Asignación y Trazabilidad')
    .setDescription('Gestión de asignación de vehículos a propietarios y auditoría')
    .setVersion('1.0')
    .addServer('http://localhost:8000')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs/reservas', app, document);

  await app.listen(process.env.PORT ?? 3002);
}
bootstrap();
