import { Injectable, OnApplicationBootstrap, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { Person } from '../persons/entities/person.entity';
import { User } from '../users/entities/user.entity';
import { Role } from '../roles/entities/role.entity';
import { UserRole } from '../user-role/entities/user-role.entity';

@Injectable()
export class AuthSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AuthSeedService.name);

  constructor(
    private readonly dataSource: DataSource,
  ) {}

  async onApplicationBootstrap() {
    try {
      await this.seedRoles();
      await this.seedDefaultUsers();
    } catch (error) {
      this.logger.error('Error en seed:', error);
    }
  }

  private async seedRoles() {
    const roleRepo = this.dataSource.getRepository(Role);
    const defaultRoles = [
      { name: 'cliente', description: 'Cliente del parqueadero' },
      { name: 'admin', description: 'Administrador del sistema' },
      { name: 'recaudador', description: 'Recaudador - emite y cobra tickets' },
      { name: 'root', description: 'Super usuario - eliminaciones físicas' },
    ];

    for (const roleData of defaultRoles) {
      const exists = await roleRepo.findOne({
        where: { name: roleData.name },
      });
      if (!exists) {
        const role = roleRepo.create(roleData);
        await roleRepo.save(role);
        this.logger.log(`Rol "${roleData.name}" creado`);
      }
    }
  }

  private async seedDefaultUsers() {
    const userRepo = this.dataSource.getRepository(User);
    const personRepo = this.dataSource.getRepository(Person);
    const roleRepo = this.dataSource.getRepository(Role);
    const userRoleRepo = this.dataSource.getRepository(UserRole);

    const defaultUsers = [
      {
        username: 'admin',
        password: 'admin123admin',
        roleName: 'admin',
        firstName: 'Admin',
        lastName: 'Sistema',
        dni: '0000000000',
        email: 'admin@sistema.com',
      },
      {
        username: 'root',
        password: 'admin123admin',
        roleName: 'root',
        firstName: 'Root',
        lastName: 'Superusuario',
        dni: '0000000001',
        email: 'root@sistema.com',
      },
      {
        username: 'recaudador',
        password: 'admin123admin',
        roleName: 'recaudador',
        firstName: 'Carlos',
        lastName: 'Recaudador',
        dni: '0000000002',
        email: 'recaudador@sistema.com',
      },
      {
        username: 'cliente',
        password: 'admin123admin',
        roleName: 'cliente',
        firstName: 'Juan',
        lastName: 'Cliente',
        dni: '0000000003',
        email: 'cliente@sistema.com',
      },
    ];

    const salt = await bcrypt.genSalt();

    for (const uData of defaultUsers) {
      const passwordHash = await bcrypt.hash(uData.password, salt);

      let user = await userRepo.findOne({
        where: { username: uData.username },
        relations: { person: true },
      });

      if (user) {
        user.passwordHash = passwordHash;
        user.active = true;
        await userRepo.save(user);
      } else {
        let person = await personRepo.findOne({ where: { dni: uData.dni } });
        if (!person) {
          person = personRepo.create({
            firstName: uData.firstName,
            lastName: uData.lastName,
            middleName: '',
            dni: uData.dni,
            email: uData.email,
            phone: '0999999999',
            nationality: 'ecuatoriana',
            address: 'Sistema',
          });
          person = await personRepo.save(person);
        }

        user = userRepo.create({
          idPerson: person.id,
          username: uData.username,
          passwordHash,
        });
        user = await userRepo.save(user);
      }

      const role = await roleRepo.findOne({ where: { name: uData.roleName } });
      if (role) {
        const exists = await userRoleRepo.findOne({
          where: { idUser: user.idPerson, idRole: role.id },
        });
        if (!exists) {
          const ur = userRoleRepo.create({
            idUser: user.idPerson,
            idRole: role.id,
          });
          await userRoleRepo.save(ur);
        }
      }

      if (uData.username === 'admin') {
        const userRoles = await userRoleRepo.find({
          where: { idUser: user.idPerson },
          relations: { role: true },
        });
        for (const ur of userRoles) {
          if (ur.role && ur.role.name !== 'admin') {
            await userRoleRepo.remove(ur);
          }
        }
      }

      this.logger.log(`Usuario seed listo: ${uData.username} / ${uData.password} (rol: ${uData.roleName})`);
    }
  }
}
