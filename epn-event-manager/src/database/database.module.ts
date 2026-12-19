import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CreateEventEntity } from './entities/create-event.entity';
import { UpdateEventEntity } from './entities/update-event.entity';
import { DeleteEventEntity } from './entities/delete-event.entity';
import { QueryEventEntity } from './entities/query-event.entity';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        // DB_PATH permite cambiar el archivo (o usar ':memory:' en pruebas).
        const database = process.env.DB_PATH ?? 'db/events.sqlite';
        if (database !== ':memory:') {
          // Crea la carpeta si no existe (p. ej. en un clon nuevo del repo).
          mkdirSync(dirname(database), { recursive: true });
        }
        return {
          type: 'better-sqlite3' as const,
          database,
          entities: [
            CreateEventEntity,
            UpdateEventEntity,
            DeleteEventEntity,
            QueryEventEntity,
          ],
          synchronize: true,
        };
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
