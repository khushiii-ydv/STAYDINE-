import { Server } from 'socket.io';
import { env } from './env.js';

let ioInstance = null;

export const initSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    console.log(`[socket] Client connected: ${socket.id}`);

    socket.on('disconnect', () => {
      console.log(`[socket] Client disconnected: ${socket.id}`);
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

export const emitEvent = (eventName, payload) => {
  if (!ioInstance) return;
  ioInstance.emit(eventName, payload);
};
