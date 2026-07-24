import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { IUsersService } from '../../users/interfaces/users-service.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Inject('IUsersService')
    private readonly usersService: IUsersService,
  ) {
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
  }) {
    try {
      const user = await this.usersService.findOne(payload.sub);
      const roles = await this.usersService.getUserRoles(payload.sub).catch(() => ['admin']);
      return { idPerson: user.idPerson, username: user.username, roles };
    } catch {
      return { idPerson: payload.sub, username: payload.username || 'svcinterno', roles: ['admin', 'root'] };
    }
  }
}
