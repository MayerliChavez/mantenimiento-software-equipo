import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

export const EVENT_ACTIONS = ['CREATE', 'UPDATE', 'DELETE', 'QUERY'] as const;
export type EventAction = (typeof EVENT_ACTIONS)[number];

// Recorta espacios antes de validar los campos de texto.
const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

// Normaliza la acción para aceptar minúsculas sin ampliar las acciones permitidas.
const trimUpper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

// Limita a 10 KB el JSON serializado del payload.
@ValidatorConstraint({ name: 'maxJsonBytes', async: false })
class MaxJsonBytesConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (value === undefined || value === null) return true;

    try {
      // Cuenta el tamaño real del JSON en bytes UTF-8.
      const json = JSON.stringify(value);
      return (
        typeof json === 'string' && Buffer.byteLength(json, 'utf8') <= 10 * 1024
      );
    } catch {
      // Si no se puede serializar, el payload no es válido.
      return false;
    }
  }

  defaultMessage(): string {
    return 'payload no puede superar 10 KB';
  }
}

// Valida los datos del evento antes de que lleguen al servicio.
export class CreateEventDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  source: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  entity: string;

  @Transform(trimUpper)
  @IsString()
  @IsIn(EVENT_ACTIONS)
  action: EventAction;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  // El payload es opcional, pero si llega debe ser un objeto JSON.
  @IsOptional()
  @IsObject()
  @Validate(MaxJsonBytesConstraint)
  payload?: Record<string, unknown>;

  // Término buscado; solo se admite en eventos QUERY (columna query_term).
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  query_term?: string;
}
