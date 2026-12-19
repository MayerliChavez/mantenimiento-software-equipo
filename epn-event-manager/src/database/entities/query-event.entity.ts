import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('query_events')
export class QueryEventEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ nullable: true })
  source: string;

  @Column({ nullable: true })
  entity: string;

  @Column({ nullable: true })
  action: string;

  @Column({ nullable: true })
  title: string;

  @Column({ nullable: true })
  description: string;

  @Column({ type: 'text', nullable: true })
  payload: string;

  // Término buscado; se recibe en el campo opcional query_term del DTO.
  @Column({ nullable: true })
  query_term: string;

  @Column({ nullable: true })
  event_date: string;
}
