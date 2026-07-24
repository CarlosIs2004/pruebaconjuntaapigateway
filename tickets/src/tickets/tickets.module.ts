import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TicketsController } from './tickets.controller';
import { TicketsService } from './tickets.service';
import { Ticket } from './entities/ticket.entity';
import { ValidationModule } from '../common/validation/validation.module';
import { SseModule } from '../sse/sse.module';

import { EventPublisher } from '../common/event-publisher.service';

@Module({
  imports: [TypeOrmModule.forFeature([Ticket]), ValidationModule, SseModule],
  controllers: [TicketsController],
  providers: [TicketsService, EventPublisher],
  exports: [TicketsService],
})
export class TicketsModule {}
