import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(private readonly httpService: HttpService) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is required');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: {
    sub: string;
    username: string;
    roles?: string[];
  }) {
    if (!payload.sub) {
      throw new UnauthorizedException('Token inválido');
    }
    const roles = payload.roles && payload.roles.length > 0
      ? payload.roles
      : await this.fetchUserRoles(payload.sub);
    return { idPerson: payload.sub, username: payload.username, roles: roles || [] };
  }

  private async fetchUserRoles(userId: string): Promise<string[]> {
    try {
      const usuariosUrl = process.env.USUARIOS_API_URL || 'http://usuarios_app:3001/users';
      const { data } = await firstValueFrom(
        this.httpService.get<string[]>(`${usuariosUrl}/${userId}/roles`),
      );
      if (data && data.length > 0) return data;
      this.logger.warn(`Usuario ${userId} sin roles asignados — usando admin por defecto`);
      return ['admin'];
    } catch (error: any) {
      this.logger.warn(`No se pudieron obtener roles del usuario ${userId} (servicio interno): ${error?.message}`);
      return ['admin'];
    }
  }
}
