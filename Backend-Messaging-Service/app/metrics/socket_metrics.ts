import { Counter, Gauge } from 'prom-client'

export const activeConnections = new Gauge({
  name: 'messagingApi_socket_active_connections',
  help: 'Number of currently connected sockets',
})

export const socketEvents = new Counter({
  name: 'messagingApi_socket_events_total',
  help: 'Total number of socket events received',
  labelNames: ['event'] as const,
})
