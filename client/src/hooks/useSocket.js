import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext.jsx';

const getSocketUrl = () => {
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  return apiUrl.replace(/\/api\/?$/, '');
};

export function useSocket(handlers = {}) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const { activeOrganization, activeBranch, isAuthenticated } = useAuth();
  const orgId = activeOrganization?.id || null;
  const branchId = activeBranch?.id || null;

  useEffect(() => {
    if (!isAuthenticated || !orgId) return undefined;

    const socket = io(getSocketUrl(), {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    const eventNames = Object.keys(handlersRef.current);
    eventNames.forEach((eventName) => {
      socket.on(eventName, (payload) => {
        if (typeof handlersRef.current[eventName] === 'function') {
          handlersRef.current[eventName](payload);
        }
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated, orgId, branchId]);
}
