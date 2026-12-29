/*
 * Skickar pushnotiser. Anropas var femte minut av supabase/cron.sql.
 * Vad som ska skickas avgörs av databasfunktionen form30_push_due. Nycklarna ligger i tabellen
 * form30_config, som bara den här funktionen kan läsa. De skapas här vid första anropet.
 */
import webpush from 'npm:web-push@3.6.7';

const env = (name: string): string => Deno.env.get(name) ?? '';

async function rpc(fn: string, body: object) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${fn}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/** Skapar notisernas nycklar en enda gång. Byts de senare måste alla slå på notiser igen. */
async function createKeys(): Promise<void> {
  const { publicKey, privateKey } = webpush.generateVAPIDKeys();
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/form30_config?on_conflict=name`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates' },
    body: JSON.stringify([{ name: 'VAPID_PUBLIC_KEY', value: publicKey }, { name: 'VAPID_PRIVATE_KEY', value: privateKey }]),
  });
  if (!res.ok) throw new Error(`Nycklarna kunde inte sparas: ${res.status} ${await res.text()}`);
}

Deno.serve(async (request: Request) => {
  const given = request.headers.get('x-cron-secret');
  if (!given) return new Response('Nekad', { status: 401 });
  let config: Record<string, string> = await rpc('form30_config_load', {});
  if (!config.CRON_SECRET || given !== config.CRON_SECRET) return new Response('Nekad', { status: 401 });

  if (!config.VAPID_PRIVATE_KEY) {
    await createKeys();
    config = await rpc('form30_config_load', {});
  }
  webpush.setVapidDetails(config.VAPID_SUBJECT, config.VAPID_PUBLIC_KEY, config.VAPID_PRIVATE_KEY);
  const due = await rpc('form30_push_due', {});
  // Alla på en gång. Databasen väntar bara några sekunder på svaret, och en långsam mottagare får inte stoppa de andra.
  const results: boolean[] = await Promise.all(due.map(async ({ endpoint, p256dh, auth, title, body, tag }: Record<string, string>) => {
    try {
      await webpush.sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify({ title, body, tag }), { TTL: 6 * 3600, timeout: 4_000 });
      return true;
    } catch (error) {
      // 404 och 410: telefonen har avregistrerat sig.
      const { statusCode } = error as { statusCode?: number };
      if (statusCode === 404 || statusCode === 410) await rpc('form30_push_remove', { p_endpoint: endpoint }).catch((e) => console.error(String(e)));
      else console.error('Notisen kunde inte skickas', statusCode, String(error));
      return false;
    }
  }));
  return Response.json({ due: due.length, sent: results.filter(Boolean).length });
});
