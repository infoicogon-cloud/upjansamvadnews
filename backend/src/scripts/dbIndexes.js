/** Rebuilds all indexes and re-runs one-time data fixes.  npm run db:indexes  (add :prod for the live database) */
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { maintainDatabase } from './bootstrap.js';

await connectDB();
await maintainDatabase({ force: true });
for (const name of mongoose.modelNames().sort()) {
  // eslint-disable-next-line no-await-in-loop
  const idx = await mongoose.model(name).collection.indexes().catch(() => []);
  console.log(`  ${name.padEnd(18)} ${idx.map((i) => i.name).join(', ')}`);
}
await mongoose.disconnect();
