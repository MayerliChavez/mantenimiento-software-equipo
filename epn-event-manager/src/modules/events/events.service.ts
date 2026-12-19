import {
  BadRequestException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CreateEventDto, EVENT_ACTIONS } from './dto/create-event.dto';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';

const eventDateColumns = {
  create_events: 'recorded_at',
  update_events: 'timestamp',
  delete_events: 'createdAt',
  query_events: 'event_date',
} as const;

type EventTable = keyof typeof eventDateColumns;

type EventFilter = { column: 'source' | 'entity'; value: string };

type EventLogRow = {
  id: number;
  source: string | null;
  entity: string | null;
  action: string | null;
  title: string | null;
  description: string | null;
  payload: string | null;
  eventDate: string | null;
  query_term: string | null;
  _table: EventTable;
};

type EventCounts = {
  create: number;
  update: number;
  delete: number;
  query: number;
};

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(CreateEventEntity)
    private readonly createRepo: Repository<CreateEventEntity>,
    @InjectRepository(UpdateEventEntity)
    private readonly updateRepo: Repository<UpdateEventEntity>,
    @InjectRepository(DeleteEventEntity)
    private readonly deleteRepo: Repository<DeleteEventEntity>,
    @InjectRepository(QueryEventEntity)
    private readonly queryRepo: Repository<QueryEventEntity>,
  ) {}

  async registerEvent(dto: CreateEventDto): Promise<{ ok: boolean }> {
    // El ValidationPipe ya normaliza y valida; esto protege usos sin el pipe.
    const action = String(dto.action ?? '').toUpperCase();
    if (!(EVENT_ACTIONS as readonly string[]).includes(action)) {
      throw new BadRequestException(
        'Acción no soportada. Usa CREATE, UPDATE, DELETE o QUERY.',
      );
    }
    if (dto.query_term !== undefined && action !== 'QUERY') {
      throw new BadRequestException(
        'query_term solo se admite en eventos QUERY.',
      );
    }

    const base = {
      source: dto.source,
      entity: dto.entity,
      action,
      title: dto.title,
      description: dto.description,
      payload: JSON.stringify(dto.payload ?? {}),
    };
    // Adaptativo: fecha en UTC con formato ISO 8601 (no depende de la PC)
    const nowUtc = new Date().toISOString();

    try {
      switch (action) {
        case 'CREATE':
          await this.createRepo.save(
            this.createRepo.create({ ...base, recorded_at: nowUtc }),
          );
          break;
        case 'UPDATE':
          await this.updateRepo.save(
            this.updateRepo.create({ ...base, timestamp: nowUtc }),
          );
          break;
        case 'DELETE':
          await this.deleteRepo.save(
            this.deleteRepo.create({ ...base, createdAt: nowUtc }),
          );
          break;
        case 'QUERY':
          await this.queryRepo.save(
            this.queryRepo.create({
              ...base,
              query_term: dto.query_term,
              event_date: nowUtc,
            }),
          );
          break;
      }
    } catch (error) {
      // Conserva el estado de errores HTTP y registra los fallos inesperados.
      if (error instanceof HttpException) {
        throw error;
      }
      this.logger.error(
        'No se pudo registrar el evento',
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException('No se pudo registrar el evento');
    }

    return { ok: true };
  }

  findAll(): Promise<object[]> {
    return this.listEvents();
  }

  findBySource(source: string): Promise<object[]> {
    return this.listEvents({ column: 'source', value: source });
  }

  findByEntity(entity: string): Promise<object[]> {
    return this.listEvents({ column: 'entity', value: entity });
  }

  async getStats(): Promise<EventCounts & { total: number }> {
    const [counts] = await this.dataSource.query<EventCounts[]>(`
      SELECT
        (SELECT COUNT(*) FROM create_events) AS "create",
        (SELECT COUNT(*) FROM update_events) AS "update",
        (SELECT COUNT(*) FROM delete_events) AS "delete",
        (SELECT COUNT(*) FROM query_events) AS "query"
    `);

    return {
      ...counts,
      total: counts.create + counts.update + counts.delete + counts.query,
    };
  }

  // Une las cuatro tablas en una sola consulta ordenada por fecha UTC.
  // El filtro usa parámetros (?) y la columna sale de una lista fija.
  private async listEvents(filter?: EventFilter): Promise<object[]> {
    const tables = Object.entries(eventDateColumns) as [EventTable, string][];
    const where = filter ? `WHERE "${filter.column}" = ?` : '';

    const eventSelects = tables.map(
      ([table, dateColumn]) => `
        SELECT id, source, entity, action, title, description, payload,
               "${dateColumn}" AS eventDate, '${table}' AS _table,
               ${table === 'query_events' ? 'query_term' : 'NULL AS query_term'}
        FROM "${table}" ${where}
      `,
    );
    const params = filter ? tables.map(() => filter.value) : [];

    const rows = await this.dataSource.query<EventLogRow[]>(
      `
      SELECT * FROM (${eventSelects.join(' UNION ALL ')})
      ORDER BY COALESCE(eventDate, '') GLOB '????-??-??T??:??:??.???Z',
               eventDate, _table, id
    `,
      params,
    );

    return rows.map(({ eventDate, query_term, ...event }) => ({
      ...event,
      [eventDateColumns[event._table]]: eventDate,
      ...(event._table === 'query_events' ? { query_term } : {}),
    }));
  }
}
