import {
    IsIP,
    IsNotEmpty,
    IsObject,
    IsOptional,
    IsString,
    Matches,
    MaxLength,
    MinLength,
  
} from 'class-validator';

export class CreateAuditEventDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(7)
  @MaxLength(50)
  @Matches(/^(ms-[a-zA-Z]+)$/, {
    message: 'El servicio debe comenzar con "ms-" seguido de letras.',
  })
  servicio!: string; //ms-users , ms-auth, ms-products, etc.

  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(10)
  @Matches(/^(CREATE|UPDATE|DELETE|LOGIN|LOGOUT|SELECT)$/, {
    message:
      'La acción debe ser una de las siguientes: CREATE, UPDATE, DELETE, LOGIN, LOGOUT, SELECT.',
  })
  accion!: string; //CREATE - UPDATE - DELETE - LOGIN - LOGOUT - SELECT

  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(15)
  @Matches(/^[A-Z-]+$/, {
    message: 'El campo solo debe contener letras mayúsculas y guiones medios.',
  })
  entidad!: string; //ROL-USUARIOS

  @IsObject()
  @IsOptional()
  datos?: Record<string, any>; //

  @IsString()
  @IsOptional()
  @MaxLength(50)
  usuario?: string; 

    @IsString()
    @IsOptional()
    @MaxLength(50)
    rol?: string; //ADMIN - USER - GUEST

  @IsIP('4', { message: 'La dirección IP debe ser una dirección IPv4 válida.' })
  @IsNotEmpty()
  ip!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  mac?: string;

  @IsOptional()
  timestamp?: string;
}