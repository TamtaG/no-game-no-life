/**
 * One-time: turn an existing user (by default the seeded demo user, who holds
 * everything you've done so far) into YOUR account, keeping all their data:
 * XP, level, weeks, normal week, quests and attempts.
 *
 *   npm run account:claim
 *
 * It asks for your email, name and a new password in this terminal (the
 * password is not shown while you type and is stored only as a scrypt hash),
 * then signs out any old sessions of that user.
 *
 * Optional: --from other@email.com to claim a different existing user.
 */
import 'dotenv/config';
import { createInterface } from 'node:readline';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const fromIndex = process.argv.indexOf('--from');
const FROM = fromIndex > 0 ? process.argv[fromIndex + 1] : 'demo@ngnl.local';

// One reader for all questions; while `muted`, nothing typed is echoed (for passwords).
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
let muted = false;
const output = rl as unknown as { _writeToOutput: (s: string) => void };
const write = output._writeToOutput.bind(rl);
output._writeToOutput = (s: string) => {
  if (!muted) write(s);
};

// Answers are queued as lines, so none are lost if they arrive before the question.
const lines = rl[Symbol.asyncIterator]();

async function ask(question: string, hidden = false): Promise<string> {
  process.stdout.write(question);
  muted = hidden;
  const { value, done } = await lines.next();
  muted = false;
  if (hidden) process.stdout.write('\n');
  if (done) throw new Error('No answer given. Nothing changed.');
  return value as string;
}

async function main(): Promise<void> {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  try {
    const user = await prisma.user.findUnique({ where: { email: FROM }, select: { id: true, name: true, totalXp: true } });
    if (!user) throw new Error(`No user with email ${FROM}. Nothing changed.`);
    console.log(`Claiming ${FROM} (${user.name}, ${user.totalXp} XP). All their data stays.\n`);

    const email = (await ask('Your email: ')).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('That does not look like an email address. Nothing changed.');
    const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (taken && taken.id !== user.id) throw new Error(`${email} already belongs to another account. Nothing changed.`);

    const name = (await ask('Your name: ')).trim();
    if (!name) throw new Error('A name is required. Nothing changed.');

    const password = await ask('New password (at least 8 characters, hidden): ', true);
    if (password.length < 8) throw new Error('The password needs at least 8 characters. Nothing changed.');
    const again = await ask('Same password again: ', true);
    if (again !== password) throw new Error('The passwords did not match. Nothing changed.');

    const passwordHash = await new PasswordHasher().hash(password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { email, name, passwordHash } }),
      prisma.session.deleteMany({ where: { userId: user.id } }),
    ]);
    console.log(`\nDone. Sign in as ${email} with your new password.`);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
