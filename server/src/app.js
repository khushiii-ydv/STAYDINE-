import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { prisma } from './config/database.js';
import { notFoundHandler, errorHandler } from './middleware/errorMiddleware.js';
import { csrfProtection } from './middleware/csrfMiddleware.js';
import { sendSuccess } from './utils/apiResponse.js';
import authRoutes from './routes/authRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import tableRoutes from './routes/tableRoutes.js';
import menuRoutes from './routes/menuRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import kotRoutes from './routes/kotRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import billingRoutes from './routes/billingRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import roomRoutes from './routes/roomRoutes.js';
import guestRoutes from './routes/guestRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import stayRoutes from './routes/stayRoutes.js';
import roomServiceRoutes from './routes/roomServiceRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import staffRoutes from './routes/staffRoutes.js';
import organizationRoutes from './routes/organizationRoutes.js';
import branchRoutes from './routes/branchRoutes.js';
import invitationRoutes from './routes/invitationRoutes.js';
import platformRoutes from './routes/platformRoutes.js';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);
app.use(morgan(env.NODE_ENV === 'development' ? 'dev' : 'combined'));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(csrfProtection);

app.get('/api/health', async (_req, res) => {
  let database = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = 'connected';
  } catch {
    database = 'unreachable';
  }

  return sendSuccess(res, {
    message: 'StayDine API is running',
    data: {
      service: 'staydine-server',
      environment: env.NODE_ENV,
      database,
      timestamp: new Date().toISOString(),
    },
  });
});

app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/kot', kotRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/guests', guestRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/stays', stayRoutes);
app.use('/api/room-service', roomServiceRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/organization', organizationRoutes);
app.use('/api/branches', branchRoutes);
app.use('/api/invitations', invitationRoutes);
app.use('/api/platform', platformRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
