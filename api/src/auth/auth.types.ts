/** The signed-in user, as every request sees it (loaded fresh on each request). */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  locale: 'ka' | 'en';
}

// Tell @nestjs/authentication our user type, so @CurrentUser() and
// AuthenticationContext are typed everywhere.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
  }
}
