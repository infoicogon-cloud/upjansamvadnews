/**
 * Administrator accounts live in the database (password stored as a bcrypt hash), not in .env.
 *
 *   npm run admin -- list
 *   npm run admin -- create   [--name "Full Name"] [--email you@example.com]
 *   npm run admin -- password [--email you@example.com]      (set a new password)
 *   npm run admin -- email    --email old@example.com --new new@example.com
 *
 * You are asked for anything not given as a flag. Passwords are typed hidden and never echoed.
 * (--password is accepted for scripted setups, but it stays in your shell history.)
 */
import readline from 'node:readline';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';

const [cmd = 'help', ...rest] = process.argv.slice(2);
const flags = {};
for (let i = 0; i < rest.length; i += 1) if (rest[i].startsWith('--')) { flags[rest[i].slice(2)] = rest[i + 1]; i += 1; }

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(s); else if (!/[\r\n]/.test(s)) rl.output.write('*'); };
    }
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
  });
}

const strong = (p) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);

async function askPassword() {
  if (flags.password) {
    if (!strong(flags.password)) throw new Error('Password must be at least 8 characters with letters and numbers.');
    return flags.password;
  }
  for (;;) {
    // eslint-disable-next-line no-await-in-loop
    const p1 = await ask('New password (min 8 chars, letters + numbers): ', { hidden: true });
    if (!strong(p1)) { console.log('  Too weak. Use at least 8 characters with letters and numbers.'); continue; }
    // eslint-disable-next-line no-await-in-loop
    const p2 = await ask('Repeat password: ', { hidden: true });
    if (p1 !== p2) { console.log('  The passwords do not match. Try again.'); continue; }
    return p1;
  }
}

async function findAdmin(email) {
  const e = (email || (await ask('Admin email: '))).toLowerCase();
  const u = await User.findOne({ email: e, role: 'admin' }).select('+password +tokenVersion');
  if (!u) throw new Error(`No administrator with email ${e}. Run "npm run admin -- list".`);
  return u;
}

async function main() {
  if (cmd === 'help' || !['list', 'create', 'password', 'email'].includes(cmd)) {
    console.log('Usage: npm run admin -- <list | create | password | email> [--name ..] [--email ..] [--new ..]');
    return;
  }
  await connectDB();

  if (cmd === 'list') {
    const admins = await User.find({ role: 'admin' }).select('name email status lastLoginAt createdAt').sort({ createdAt: 1 }).lean();
    if (!admins.length) console.log('No administrators yet. Create one with: npm run admin -- create');
    for (const a of admins) console.log(`  ${a.email}  (${a.name}, ${a.status}, created ${a.createdAt?.toISOString().slice(0, 10)})`);
  }

  if (cmd === 'create') {
    const name = flags.name || (await ask('Full name: '));
    const email = (flags.email || (await ask('Email (used to log in): '))).toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.');
    if (await User.exists({ email })) throw new Error(`An account with ${email} already exists. Use "npm run admin -- password" to change its password.`);
    const password = await askPassword();
    await User.create({ name, email, password, role: 'admin', status: 'active' });
    console.log(`Administrator created: ${email}. Log in at /login.`);
  }

  if (cmd === 'password') {
    const u = await findAdmin(flags.email);
    u.password = await askPassword();
    u.tokenVersion = (u.tokenVersion || 0) + 1; // signs out existing sessions
    await u.save();
    console.log(`Password updated for ${u.email}. Existing sessions were signed out.`);
  }

  if (cmd === 'email') {
    const u = await findAdmin(flags.email);
    const next = (flags.new || (await ask('New email: '))).toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(next)) throw new Error('Enter a valid email address.');
    if (await User.exists({ email: next, _id: { $ne: u._id } })) throw new Error(`${next} is already used by another account.`);
    u.email = next;
    await u.save();
    console.log(`Admin login email changed to ${next}.`);
  }
}

main()
  .catch((e) => { console.error(`Error: ${e.message}`); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
