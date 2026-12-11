import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: 'enter a valid email address' }).max(254));

export const registerSchema = z.strictObject({
  email,
  name: z.string().trim().min(1, 'name is required').max(80),
  // Length is checked at sign-up only, so passwords set under older rules still sign in.
  password: z.string().min(8, 'password must be at least 8 characters').max(200),
  inviteCode: z.string().trim().min(1, 'invite code is required').max(200),
  locale: z.enum(['ka', 'en']).default('ka'),
});
export type Register = z.infer<typeof registerSchema>;

export const signInSchema = z.strictObject({
  email,
  password: z.string().min(1, 'password is required').max(200),
});
export type SignIn = z.infer<typeof signInSchema>;
