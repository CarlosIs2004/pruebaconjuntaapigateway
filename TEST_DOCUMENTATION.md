# Documentación de Pruebas - Parqueadero

**Estado actual:** ✅ 210 tests unitarios/integración pasando, 20 E2E listos

---

## Microservicio `usuarios` (NestJS) — 12 suites, 77 tests ✅

### 1. `app.controller.spec.ts` — AppController
| Test | Descripción |
|------|-------------|
| `root › should return health check message` | Verifica que el endpoint raíz devuelva un string de health check |

### 2. `auth/auth.controller.spec.ts` — AuthController
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el controlador exista |
| `login › should call authService.login and return tokens` | Login con credenciales válidas retorna tokens |
| `register › should call authService.register and return tokens` | Registro completo retorna tokens |
| `refresh › should return new access token` | Refresh token retorna nuevo access token |

### 3. `auth/auth.service.spec.ts` — AuthService
| Test | Descripción |
|------|-------------|
| `login › should return tokens when credentials are valid` | Login exitoso publica evento LOGIN |
| `login › should throw UnauthorizedException when credentials are invalid` | Credenciales inválidas lanzan excepción |
| `register › should register a new user successfully` | Registro transaccional (QueryRunner) con 4 repositorios |
| `register › should throw ConflictException when username already exists` | Username duplicado lanza ConflictException y hace rollback |
| `refreshToken › should return new access token when refresh token is valid` | Refresh token válido renueva access token |
| `refreshToken › should throw UnauthorizedException when refresh token is invalid` | Refresh token inválido lanza excepción |

### 4. `common/integration/users-service-integration.spec.ts` — UsersService Integration
| Test | Descripción |
|------|-------------|
| `create -> find -> softDelete cycle` | Ciclo completo CRUD: crear, buscar, desactivar |
| `validateUser accepts valid credentials` | Validación de credenciales correctas |
| `validateUser rejects inactive user` | Usuario inactivo es rechazado |
| `validateUser rejects wrong password` | Contraseña incorrecta es rechazada |

### 5. `persons/persons.controller.spec.ts` — PersonsController
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el controlador exista |

### 6. `persons/persons.service.spec.ts` — PersonsService
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el servicio exista |
| `findAll › should return all persons with user relations` | Lista todas las personas con relación user |
| `findOne › should return a person when found` | Persona encontrada por ID |
| `findOne › should throw NotFoundException when person not found` | Persona no encontrada lanza excepción |
| `createOnlyPerson › should create a new person` | Creación exitosa publica evento CREATE |
| `createOnlyPerson › should throw ConflictException when person with DNI/email exists and is active` | DNI/email duplicado activo lanza ConflictException |
| `createOnlyPerson › should reactivate inactive person with same DNI/email` | Persona inactiva con mismo DNI/email se reactiva |
| `update › should update person firstName` | Actualización de nombre publica evento UPDATE |
| `update › should throw ConflictException when deactivating person with active assignment` | Desactivar persona con asignaciones activas lanza excepción |
| `softDelete › should soft delete person and user` | Desactivación lógica de persona y usuario |
| `hardDelete › should permanently delete person and user` | Eliminación física de persona y usuario |

### 7. `roles/roles.controller.spec.ts` — RolesController
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el controlador exista |

### 8. `roles/roles.service.spec.ts` — RolesService
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el servicio exista |
| `create › should create a role successfully` | Creación exitosa publica evento CREATE |
| `create › should throw ConflictException when role name already exists` | Nombre de rol duplicado lanza excepción |
| `findAll › should return all roles` | Lista todos los roles |
| `findOne › should return a role when found` | Rol encontrado por ID |
| `findOne › should throw NotFoundException when role not found` | Rol no encontrado lanza excepción |
| `update › should update role description without checking name conflict` | Actualización de descripción sin conflicto de nombre |
| `update › should throw ConflictException when updating to existing name used by another role` | Nombre de rol duplicado en actualización lanza excepción |
| `update › should allow updating name when no conflict exists` | Cambio de nombre sin conflicto es exitoso |
| `softDelete › should deactivate role` | Desactivación lógica de rol publica evento DELETE |
| `hardDelete › should permanently delete role` | Eliminación física de rol |

### 9. `user-role/user-role.controller.spec.ts` — UserRoleController
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el controlador exista |

### 10. `user-role/user-role.service.spec.ts` — UserRoleService
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el servicio exista |
| `assignRole › should assign role when no existing assignment` | Asignación de rol exitosa con desactivación de previas |
| `assignRole › should reactivate existing inactive assignment` | Reactivación de asignación inactiva existente |
| `assignRole › should deactivate previous active roles before assigning` | Desactivación de roles activos previos |
| `removeRole › should deactivate role assignment` | Desactivación de asignación de rol |
| `removeRole › should throw NotFoundException when assignment not found` | Asignación no encontrada lanza excepción |
| `findRolesByUser › should return active roles for user` | Roles activos de un usuario |
| `findUsersByRole › should return active users for role` | Usuarios activos de un rol |
| `hardDelete › should permanently delete role assignment` | Eliminación física de asignación |
| `hardDelete › should throw NotFoundException when not found` | Asignación no encontrada en hardDelete |

### 11. `users/users.controller.spec.ts` — UsersController
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el controlador exista |
| `create › should call usersService.create with request data` | Creación de usuario con datos de request |
| `findAll › should return all users` | Lista todos los usuarios |
| `findOne › should return a user by id` | Usuario encontrado por ID |
| `update › should update user and hash password if provided` | Actualización de usuario |
| `remove › should soft delete user` | Desactivación lógica de usuario |
| `hardRemove › should hard delete user` | Eliminación física de usuario |
| `getRoles › should return user roles` | Obtener roles de un usuario |

### 12. `users/users.service.spec.ts` — UsersService
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el servicio exista |
| `create › should create a new user successfully` | Creación exitosa con hash de contraseña |
| `create › should throw ConflictException when username already exists and active` | Username duplicado activo lanza excepción |
| `create › should reactivate an existing inactive user` | Reactivación de usuario inactivo |
| `findAll › should return an array of users` | Lista todos los usuarios |
| `findAll › should return empty array when no users exist` | Lista vacía cuando no hay usuarios |
| `findOne › should return a user when found` | Usuario encontrado por ID |
| `findOne › should throw NotFoundException when user not found` | Usuario no encontrado lanza excepción |
| `validateUser › should return user when credentials are valid` | Validación de credenciales correctas con bcrypt.compare |
| `validateUser › should return null when user not found` | Usuario inexistente retorna null |
| `validateUser › should return null when password does not match` | Contraseña incorrecta retorna null |
| `validateUser › should return null when user is inactive` | Usuario inactivo retorna null |
| `update › should update user fields successfully` | Actualización de campos de usuario |
| `update › should throw ConflictException when updating to existing username` | Username duplicado en actualización lanza excepción |
| `softDelete › should deactivate user` | Desactivación lógica de usuario |
| `softDelete › should do nothing when user not found` | Usuario inexistente en softDelete no hace nada |
| `hardDelete › should permanently delete user` | Eliminación física incluyendo UserRole |
| `getUserRoles › should return user roles` | Roles de usuario desde UserRole |
| `getUserRoles › should return default admin role when no roles found` | Rol admin por defecto cuando no hay roles |

---

## Microservicio `vehiculos` (NestJS) — 5 suites, 29 tests ✅

### 1. `app.controller.spec.ts` — AppController
| Test | Descripción |
|------|-------------|
| `root › should return health check message` | Verifica health check del microservicio |

### 2. `vehiculos/factory/factory.vehiculo.spec.ts` — FactoryVehiculos
| Test | Descripción |
|------|-------------|
| `crear › should create an Auto instance when tipo is auto` | Factory crea instancia de Auto con datos completos |
| `crear › should create a Motocicleta instance when tipo is moto` | Factory crea instancia de Motocicleta |
| `crear › should create a Camioneta instance when tipo is camioneta` | Factory crea instancia de Camioneta |
| `crear › should throw an error for unsupported tipo` | Tipo no soportado lanza error |
| `crear › should copy all datos properties to the created vehicle` | Todas las propiedades se copian al vehículo creado |

### 3. `vehiculos/vehiculos.controller.spec.ts` — VehiculosController
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el controlador exista |
| `create › should call service.create with request data` | Creación con datos del request |
| `findAll › should return all vehicles` | Lista todos los vehículos |
| `findAll › should filter by tipo` | Filtro por tipo de vehículo |
| `findOne › should return a vehicle by id` | Vehículo encontrado por ID |
| `update › should update vehicle` | Actualización de vehículo |
| `remove › should delete vehicle` | Eliminación de vehículo |

### 4. `vehiculos/vehiculos.service.spec.ts` — VehiculosService
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el servicio exista |
| `create › should create a vehicle successfully` | Creación exitosa con evento |
| `create › should throw ConflictException when plate already exists` | Placa duplicada lanza excepción |
| `findAll › should return all vehicles` | Lista todos los vehículos |
| `findAll › should filter by tipo` | Filtro por tipo (Auto, Moto, Camioneta) |
| `findOne › should return a vehicle when found` | Vehículo encontrado por ID |
| `findOne › should throw NotFoundException when vehicle not found` | Vehículo no encontrado lanza excepción |
| `update › should update vehicle fields` | Actualización de campos |
| `update › should throw ConflictException when updating to existing plate` | Placa duplicada en actualización lanza excepción |
| `remove › should delete vehicle when no active assignments or tickets` | Eliminación exitosa sin asignaciones activas |
| `remove › should throw ConflictException when vehicle has active assignments` | Asignaciones activas impiden eliminación |
| `remove › should throw BadRequestException when vehicle has active tickets` | Tickets activos impiden eliminación |
| `remove › should delete vehicle when tickets API is unreachable` | Resiliencia: API de tickets caída no bloquea eliminación |

### 5. `integration/vehiculos-service-integration.spec.ts` — VehiculosService Integration
| Test | Descripción |
|------|-------------|
| `Factory + Service Integration › should create Auto via service and factory` | Integración factory + servicio crea Auto exitosamente |
| `Delete with ticket verification › should delete when tickets API responds with empty` | Eliminación con API de tickets respondiendo vacío |
| `Delete with ticket verification › should delete when tickets API fails (resilience)` | Resiliencia: eliminación aún si API de tickets falla |

---

## Microservicio `tickets` (NestJS) — 6 suites, 68 tests ✅

### 1. `app.controller.spec.ts` — AppController
| Test | Descripción |
|------|-------------|
| `root › should return health check message` | Verifica health check del microservicio |

### 2. `tickets/tarifas.constants.spec.ts` — TARIFAS_POR_HORA
| Test | Descripción |
|------|-------------|
| `should have correct hourly rates for all vehicle types` | Tarifas correctas: auto=2.00, moto=1.00, camioneta=3.00, bus=5.00, bicicleta=0.50 |
| `should have all expected vehicle types` | Los 5 tipos de vehículo esperados existen |
| `should have exactly 5 vehicle types` | Exactamente 5 tipos de vehículo |
| `should have positive rates for all types` | Todas las tarifas son positivas |
| `should have moto as the cheapest motorized vehicle` | Moto es el vehículo motorizado más barato |
| `pricing calculation: 3 hours auto = 6.00` | Cálculo: 3h auto = $6.00 |
| `pricing calculation: 5 hours camioneta = 15.00` | Cálculo: 5h camioneta = $15.00 |
| `pricing calculation: 2 hours moto with 0.50 discount = 1.50` | Cálculo: 2h moto - $0.50 descuento = $1.50 |
| `pricing calculation: minimum 1 hour charge for short stay` | Mínimo 1 hora para estadías cortas |

### 3. `tickets/tickets.controller.spec.ts` — TicketsController
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el controlador exista |
| `create › should call service.create with request data` | Creación con datos completos |
| `create › should use authenticated user as idEmpleado when not provided` | Usuario autenticado se usa como idEmpleado por defecto |
| `findAll › should return all tickets for staff` | Staff ve todos los tickets |
| `findAll › should return only user tickets for cliente role` | Cliente ve solo sus tickets |
| `findOne › should return ticket for staff users` | Staff ve cualquier ticket por ID |
| `findOne › should return ticket for the owner user` | Dueño ve su propio ticket |
| `findOne › should throw ForbiddenException when not owner and not staff` | Otro usuario no puede ver ticket ajeno |
| `cobrar › should call service.cobrar with payment data` | Cobro con datos de pago |
| `anular › should call service.anular` | Anulación de ticket |
| `update › should call service.update` | Actualización de ticket |
| `remove › should call service.remove` | Eliminación de ticket |
| `findByVehiculo › should return tickets for a vehicle` | Tickets por vehículo |

### 4. `tickets/tickets.service.spec.ts` — TicketsService
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el servicio exista |
| `create › should create a ticket successfully` | Creación exitosa con validaciones y eventos SSE |
| `create › should use provided estadoTicket and valorRecaudado` | Valores personalizados en creación |
| `findAll › should return all tickets ordered by createdAt DESC` | Lista ordenada por fecha descendente |
| `findByUsuario › should return tickets for a user` | Tickets por usuario |
| `findByVehiculo › should return tickets for a vehicle` | Tickets por vehículo |
| `findOne › should return a ticket when found` | Ticket encontrado por ID |
| `findOne › should throw NotFoundException when ticket not found` | Ticket no encontrado lanza excepción |
| `update › should update ticket fields` | Actualización de campos |
| `update › should validate state transitions` | Validación de transiciones de estado inválidas |
| `cobrar › should calculate payment correctly for a 2-hour stay (auto)` | Cálculo correcto: 2h auto = $4.00 |
| `cobrar › should apply discount when provided` | Descuento aplicado correctamente |
| `cobrar › should charge minimum 1 hour even for short stays` | Mínimo 1 hora para estadías de 5 min |
| `cobrar › should throw BadRequestException when ticket is not active` | Ticket no activo no se puede cobrar |
| `cobrar › should throw BadRequestException when salida is before ingreso` | Fecha de salida anterior a ingreso lanza error |
| `cobrar › should calculate correct pricing for camioneta (3.00/hr)` | Tarifa camioneta: 3h = $9.00 |
| `anular › should anulate an active ticket` | Anulación exitosa de ticket activo |
| `anular › should throw BadRequestException when ticket is not active` | Ticket no activo no se puede anular |
| `remove › should remove a ticket` | Eliminación de ticket |
| `remove › should throw NotFoundException when ticket not found` | Ticket no encontrado lanza excepción |
| `validarTransicion › should prevent anulating a paid ticket` | Ticket pagado no se puede anular |
| `validarTransicion › should prevent paying an already paid ticket` | Ticket pagado no se puede pagar de nuevo |

### 5. `common/validation/validation.service.spec.ts` — ValidationService
| Test | Descripción |
|------|-------------|
| `should be defined` | Verifica que el servicio exista |
| `validateVehiculo › should resolve when vehicle exists` | Vehículo existente validado OK |
| `validateVehiculo › should throw BadRequestException when vehicle not found (404)` | Vehículo no encontrado lanza excepción |
| `validateVehiculo › should throw BadRequestException on connection error` | Error de conexión lanza excepción |
| `validateUsuario › should resolve when user exists` | Usuario existente validado OK |
| `validateUsuario › should try persons endpoint when users endpoint returns 404` | Fallback a persons cuando users da 404 |
| `validateUsuario › should throw when both endpoints fail` | Ambos endpoints fallan lanza excepción |
| `validateEspacio › should return tipo when space is available` | Espacio disponible retorna tipo |
| `validateEspacio › should throw BadRequestException when space is not available` | Espacio ocupado lanza excepción |
| `validateEspacio › should throw BadRequestException when space not found` | Espacio no encontrado lanza excepción |
| `fetchVehiculoData › should return vehiculo data` | Datos de vehículo obtenidos correctamente |
| `fetchVehiculoData › should throw BadRequestException on 404` | Vehículo no encontrado en fetch lanza excepción |
| `validateCompatibilidad › should not throw when types are compatible (Auto -> AUTO)` | Auto compatible con espacio AUTO |
| `validateCompatibilidad › should not throw when types are compatible (Motocicleta -> MOTO)` | Moto compatible con espacio MOTO |
| `validateCompatibilidad › should not throw when types are compatible (Camioneta -> BUSETA)` | Camioneta compatible con espacio BUSETA |
| `validateCompatibilidad › should throw when types are incompatible (Auto -> MOTO)` | Auto incompatible con espacio MOTO |
| `validateCompatibilidad › should throw when types are incompatible (Motocicleta -> AUTO)` | Moto incompatible con espacio AUTO |
| `validateCompatibilidad › should not throw for unknown vehiculo type` | Tipo desconocido no bloquea |
| `updateEspacioEstado › should send PATCH request to update space state` | Actualización de estado del espacio vía PATCH |
| `updateEspacioEstado › should not throw on error (fail-safe)` | Falla en actualización de espacio no propaga error |

### 6. `integration/tickets-service-integration.spec.ts` — TicketsService Integration
| Test | Descripción |
|------|-------------|
| `full lifecycle: create -> cobrar -> anular` | Ciclo completo: crear ticket, cobrar (PAGADO), intentar anular falla |
| `Pricing Edge Cases › should calculate moto pricing correctly (1.00/hr)` | Tarifa moto: 2.5h = $3.00 (ceil(150/60)=3) |
| `Pricing Edge Cases › should handle discount where total would be 0` | Descuento de $2.00 reduce total a $0.00 |

---

## Microservicio `zonas` (Spring Boot) — 2 suites, 36 tests ✅

### `ZonaServicioImplTest` — 19 tests
| Test | Descripción |
|------|-------------|
| `listarZonas_shouldReturnAllZonas` | Lista todas las zonas con ocupación calculada |
| `listarZonas_shouldReturnEmptyList_whenNoZonas` | Lista vacía cuando no hay zonas |
| `crearZona_shouldCreateRegularZona` | Creación de zona REGULAR con código auto-generado |
| `crearZona_shouldCreateVipZona` | Creación de zona VIP |
| `crearZona_shouldThrowException_whenTipoIsNull` | Tipo nulo lanza excepción |
| `crearZona_shouldThrowException_whenNombreIsBlank` | Nombre vacío lanza excepción |
| `crearZona_shouldThrowException_whenCapacidadIsZero` | Capacidad cero lanza excepción |
| `crearZona_shouldThrowException_whenNombreAlreadyExists` | Nombre duplicado lanza excepción |
| `obtenerZonaPorId_shouldReturnZona` | Zona encontrada por ID |
| `obtenerZonaPorId_shouldThrowException_whenNotFound` | Zona no encontrada lanza excepción |
| `actualizarZona_shouldUpdateFields` | Actualización exitosa de todos los campos |
| `actualizarZona_shouldThrowException_whenReducingCapacityBelowExisting` | Reducir capacidad por debajo de espacios existentes lanza error |
| `actualizarZona_shouldThrowException_whenZonaIsInactive` | Zona inactiva no se puede actualizar |
| `activarDesactivar_shouldDeactivateActiveZona` | Desactivación de zona activa |
| `activarDesactivar_shouldActivateInactiveZona` | Activación de zona inactiva |
| `activarDesactivar_shouldThrowException_whenZonaHasActiveSpaces` | Zona con espacios activos no se puede desactivar |
| `eliminarZona_shouldDeleteZona` | Eliminación exitosa de zona |
| `eliminarZona_shouldThrowException_whenZonaHasActiveSpaces` | Zona con espacios activos no se puede eliminar |
| `eliminarZona_shouldThrowException_whenZonaNotFound` | Zona no encontrada lanza excepción |

### `EspacioServicioImplTest` — 17 tests
| Test | Descripción |
|------|-------------|
| `obtenerEspacios_shouldReturnAllSpaces` | Lista todos los espacios |
| `crearEspacio_shouldCreateSpace` | Creación exitosa de espacio en zona activa |
| `crearEspacio_shouldThrowException_whenZonaNotFound` | Zona no encontrada lanza excepción |
| `crearEspacio_shouldThrowException_whenZonaIsInactive` | Zona inactiva no permite crear espacios |
| `crearEspacio_shouldThrowException_whenZonaIsFull` | Zona llena no permite más espacios |
| `crearEspacio_shouldThrowException_whenCodigoAlreadyExists` | Código de espacio duplicado lanza excepción |
| `obtenerEspacioPorId_shouldReturnSpace` | Espacio encontrado por ID |
| `obtenerEspacioPorId_shouldThrowException_whenNotFound` | Espacio no encontrado lanza excepción |
| `cambiarEstado_shouldChangeToDisponible` | Cambio de estado a DISPONIBLE |
| `cambiarEstado_shouldThrowException_whenChangingOcupadoToInactivo` | Espacio OCUPADO no puede ir a INACTIVO |
| `cambiarEstado_shouldThrowException_whenSettingDisponibleOnInactiveZona` | Zona inactiva no permite espacios DISPONIBLES |
| `eliminarEspacio_shouldSoftDelete` | Eliminación lógica (activo=false, estado=INACTIVO) |
| `eliminarEspacio_shouldThrowException_whenOcupado` | Espacio OCUPADO no se puede eliminar |
| `eliminarEspacio_shouldThrowException_whenHasActiveTicket` | Espacio con ticket activo no se puede eliminar |
| `obtenerEspaciosPorEstado_shouldFilterByEstado` | Filtro de espacios por estado |
| `actualizarEspacio_shouldUpdateDescripcionAndTipo` | Actualización de descripción y tipo |
| `actualizarEspacio_shouldThrowException_whenZonaIsInactive` | Zona inactiva no permite actualizar espacios |

---

## E2E `e2e` (Playwright) — 5 archivos, 20 tests ⏸️ (requieren servicios corriendo)

### `tests/auth.spec.ts` — Authentication Flow
| Test | Descripción |
|------|-------------|
| `should display login page` | Login page muestra formulario |
| `should navigate to register from login` | Navegación a registro desde login |
| `should register a new user successfully` | Registro de usuario completo |
| `should show error with invalid credentials` | Error con credenciales inválidas |
| `should login with valid credentials and see dashboard` | Login exitoso redirige a dashboard |

### `tests/tickets.spec.ts` — Tickets Management
| Test | Descripción |
|------|-------------|
| `should navigate to tickets page` | Navegación a página de tickets |
| `should display ticket list` | Lista de tickets se muestra |
| `should navigate to ticket creation page` | Navegación a creación de ticket |
| `should visit a ticket detail page` | Vista de detalle de ticket |

### `tests/users-persons.spec.ts` — Users and Persons Management
| Test | Descripción |
|------|-------------|
| `should navigate to users page` | Navegación a usuarios |
| `should display users list` | Lista de usuarios se muestra |
| `should navigate to persons page` | Navegación a personas |

### `tests/vehicles.spec.ts` — Vehicle Management
| Test | Descripción |
|------|-------------|
| `should navigate to vehicles page` | Navegación a vehículos |
| `should display vehicle list` | Lista de vehículos se muestra |
| `should create a new vehicle` | Creación de vehículo desde UI |
| `should filter vehicles by type` | Filtro de vehículos por tipo |

### `tests/zones-spaces.spec.ts` — Zones and Spaces Management
| Test | Descripción |
|------|-------------|
| `should navigate to zones page` | Navegación a zonas |
| `should display zones list` | Lista de zonas se muestra |
| `should navigate to spaces page from zones` | Navegación a espacios desde zonas |
| `should display spaces list` | Lista de espacios se muestra |

---

## Resumen General

| Microservicio | Tecnología | Suites | Tests | Estado |
|---|---|---|---|---|
| `usuarios` | NestJS (Jest) | 12 | 77 | ✅ Todos pasan |
| `vehiculos` | NestJS (Jest) | 5 | 29 | ✅ Todos pasan |
| `tickets` | NestJS (Jest) | 6 | 68 | ✅ Todos pasan |
| `zonas` | Spring Boot (JUnit + Mockito) | 2 | 36 | ✅ BUILD SUCCESS |
| `e2e` | Playwright | 5 archivos | 20 | ⏸️ Requieren servicios corriendo |
| **Total** | — | **30** | **210** | **✅ 210 pasan + 20 E2E listos** |
