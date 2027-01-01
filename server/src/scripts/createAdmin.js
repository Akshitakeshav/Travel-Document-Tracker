import env from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import User from '../models/User.js';
import { registerSchema } from '../middleware/schemas.js';
import { hashPassword } from '../services/authService.js';

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith('--')) continue;
    const withoutPrefix = arg.slice(2);
    const equalsIndex = withoutPrefix.indexOf('=');
    if (equalsIndex !== -1) {
      result[withoutPrefix.slice(0, equalsIndex)] = withoutPrefix.slice(equalsIndex + 1);
    } else {
      const value = argv[index + 1];
      if (value !== undefined && !value.startsWith('--')) {
        result[withoutPrefix] = value;
        index += 1;
      } else {
        result[withoutPrefix] = '';
      }
    }
  }
  return result;
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const name = (args.name || env.adminName || 'Administrator').trim();
  const email = (args.email || env.adminEmail || '').trim().toLowerCase();
  const password = args.password || env.adminPassword || '';

  const parsed = registerSchema.safeParse({ name, email, password });
  if (!parsed.success) {
    console.error('Admin account details are invalid:');
    for (const issue of parsed.error.issues) {
      console.error(`- ${issue.path.join('.') || 'input'}: ${issue.message}`);
    }
    console.error(
      '\nUsage: npm run create-admin -- --name "Admin Name" --email admin@example.com --password "StrongPass123"\n' +
        'Or set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in server/.env.'
    );
    process.exitCode = 1;
    return;
  }

  await connectDatabase();
  try {
    const passwordHash = await hashPassword(parsed.data.password);
    const existing = await User.findOne({ email: parsed.data.email }).select('+passwordHash');

    if (existing) {
      existing.name = parsed.data.name;
      existing.passwordHash = passwordHash;
      existing.role = 'admin';
      existing.isActive = true;
      existing.tokenVersion = (existing.tokenVersion || 0) + 1;
      await existing.save();
      console.log(`Updated existing account and granted admin role: ${parsed.data.email}`);
    } else {
      await User.create({
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        role: 'admin',
        isActive: true,
      });
      console.log(`Created admin account: ${parsed.data.email}`);
    }
  } finally {
    await disconnectDatabase();
  }
}

run().catch(async (error) => {
  console.error('Could not create admin:', error.message);
  await disconnectDatabase().catch(() => {});
  process.exitCode = 1;
});
