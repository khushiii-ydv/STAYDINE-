import http from 'http';
import app from './app.js';
import { env, validateEnv } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { initSocket } from './config/socket.js';

validateEnv();

const server = http.createServer(app);
initSocket(server);

const startServer = async () => {
  try {
    await connectDatabase();
  } catch (error) {
    console.error('[db] Initial PostgreSQL connection failed:', error.message);
    if (env.NODE_ENV === 'production') {
      process.exit(1);
    }
  }

  server.listen(env.PORT, () => {
    console.log(`[server] StayDine API listening on http://localhost:${env.PORT}`);
  });
};

const shutdown = async (signal) => {
  console.log(`[server] ${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
