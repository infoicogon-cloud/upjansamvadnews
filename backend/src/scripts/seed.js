import { connectDB } from '../config/db.js';
import { ensureBaseData } from './bootstrap.js';
import mongoose from 'mongoose';

await connectDB();
await ensureBaseData();
console.log('[seed] Base data is ready.');
await mongoose.disconnect();
