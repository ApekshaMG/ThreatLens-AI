import { Response } from 'express';

const sseClients = new Set<Response>();

export const realtimeService = {
  addClient(res: Response): void {
    sseClients.add(res);
    res.on('close', () => {
      sseClients.delete(res);
    });
  },

  getClientCount(): number {
    return sseClients.size;
  },

  broadcast(eventName: string, payload: unknown): void {
    if (sseClients.size === 0) return;
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      client.write(frame);
    }
  },
};
