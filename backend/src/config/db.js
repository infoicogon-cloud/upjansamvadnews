import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  // Indexes are built once by maintainDatabase() (scripts/bootstrap.js), not on every start.
  await mongoose.connect(env.MONGO_URI, {
    autoIndex: false,
    serverSelectionTimeoutMS: 15000,
    maxPoolSize: env.SERVERLESS ? 5 : 20, // each Vercel instance needs only a few connections
  });
  console.log(`[db] Connected to MongoDB (${mongoose.connection.name})`);
  return mongoose.connection;
}
