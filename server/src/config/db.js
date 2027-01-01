import dns from 'node:dns';
import mongoose from 'mongoose';
import env from './env.js';

if (env.dnsServers.length > 0) {
  dns.setServers(env.dnsServers);
}

mongoose.set('strictQuery', true);

export async function connectDatabase(uri = env.mongoUri) {
  if (!uri) {
    throw new Error('MONGO_URI is not set. Add your MongoDB connection string to server/.env.');
  }
  if (uri.includes('<db_password>') || uri.includes('<password>')) {
    throw new Error('MONGO_URI still contains a placeholder password. Replace it with the real database password.');
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
  });
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function databaseState() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] || 'unknown';
}
