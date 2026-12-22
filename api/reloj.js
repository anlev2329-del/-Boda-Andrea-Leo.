// Reloj privado de recordatorios: solo lo puede llamar Vercel Schedules (cada 15 minutos).
import { remTick } from './data.js';
export async function POST() {
  const r = await remTick();
  console.log('recordatorios', JSON.stringify(r));
  return Response.json(r);
}
