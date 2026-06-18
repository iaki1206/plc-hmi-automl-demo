import * as db from '../db';
import { broadcastActiveThreats } from '../wsProgress';

export const otpStore = new Map<string, { code: string; expires: number }>();
export const SERVER_START_TIME = Date.now() - process.uptime() * 1000;

export async function emitActiveThreatsUpdate() {
  try {
    const stats = await db.getDashboardStats();
    const active =
      typeof (stats as any)?.activeIncidents === 'number'
        ? (stats as any).activeIncidents
        : Number((stats as any)?.activeIncidents ?? 0);
    broadcastActiveThreats(active);
  } catch {}
}
