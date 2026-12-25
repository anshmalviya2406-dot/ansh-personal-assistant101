import { runScheduled } from '../../lib/assistant.mjs';

export default async function reportWorker(request) {
  if (request.method !== 'POST' || !process.env.CRON_SECRET ||
      request.headers.get('authorization') !== 'Bearer ' + process.env.CRON_SECRET ||
      process.env.JARVIS_PRIVATE_DEPLOYMENT !== 'true') {
    return new Response(null, { status: 403 });
  }
  await runScheduled();
}

export const config = { background: true };
