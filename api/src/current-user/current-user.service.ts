import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';

/**
 * The signed-in user's id, for services. Every endpoint asks this service,
 * so they stay the same whatever the sign-in method. Without a signed-in
 * user it throws a 401 (the global guard normally stops such requests first).
 */
@Injectable()
export class CurrentUserService {
  constructor(private readonly context: AuthenticationContext) {}

  async id(): Promise<string> {
    return this.context.requireUser().id;
  }
}
