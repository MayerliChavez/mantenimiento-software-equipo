import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

// Preventivo: valida los parámetros de ruta con los mismos límites del DTO.
export class SourceParamDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  source: string;
}

export class EntityParamDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  entity: string;
}
