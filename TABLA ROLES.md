| **Microservicio** | **Cliente**                        | **Recaudador**                 | **Admin**                              | **Root**                         |
| ----------------- | ---------------------------------- | ------------------------------ | -------------------------------------- | -------------------------------- |
| **usuarios**      | Ver perfil propio, listar usuarios | Ver perfil propio              | CRUD de usuarios, roles y asignaciones | Todo lo de admin + _hard delete_ |
| **vehiculos**     | Ver vehículos (lectura)            | Ver vehículos (lectura)        | CRUD completo de vehículos             | CRUD + _hard delete_             |
| **tickets**       | Ver tickets propios                | Crear, cobrar y anular tickets | CRUD completo de tickets               | CRUD + _hard delete_             |
| **Asignaciones**  | Ver asignaciones propias           | ❌ Sin acceso                  | CRUD de asignaciones + trazabilidad    | CRUD + _hard delete_             |
| **zonas**         | Lectura de zonas y espacios        | ❌ Sin acceso                  | CRUD de zonas y espacios               | CRUD + _hard delete_             |
| **Aditoía**       | ❌ Sin acceso                      | ❌ Sin acceso                  | ❌ Sin acceso                          | ❌ Sin acceso                    |

Resumen rápido:

- cliente: Solo lectura (sus propios datos, vehículos, tickets)
- recaudador: Solo modulo de tickets (emitir/cobrar/anular)
- admin: Acceso completo de lectura/escritura a todo

- root: Todo lo de admin + eliminaciones fisicas (hard delete)
