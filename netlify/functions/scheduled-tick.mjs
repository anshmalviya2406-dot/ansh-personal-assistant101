// Netlify scheduled functions have a 30-second limit. Delegate report work
// to the background function, which can run for up to 15 minutes.
export default async function scheduledTick() {
  if (process.env.JARVIS_PRIVATE_DEPLOYMENT !== 'true') return;
  const site = process.env.URL;
  if (!site || !process.env.CRON_SECRET) {
    throw new Error('Configure the site URL and CRON_SECRET before running scheduled reports.');
  }
  const response = await fetch(new URL('/.netlify/functions/report-worker', site), {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.CRON_SECRET },
    signal: AbortSignal.timeout(20000)
  });
  if (response.status !== 202) throw new Error('Could not start the report worker (' + response.status + ').');
}
