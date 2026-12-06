// Apaga as fotos de notas cujo prazo de guarda venceu (photo_expires_on). Agendado por pg_cron; protegido por x-cron-secret.
import { createClient } from 'npm:@supabase/supabase-js@2';
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
Deno.serve(async (req) => {
  const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
  const h = req.headers.get('x-cron-secret');
  const { data: sec } = await admin.from('app_secrets').select('value').eq('name', 'cron_secret').maybeSingle();
  if (!h || !sec?.value || sec.value !== h) return json({ error: 'Não autorizado.' }, 401);
  const today = new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10);
  const { data: rows, error } = await admin.from('shop_receipts').select('id,photo_paths').not('photo_expires_on', 'is', null).lte('photo_expires_on', today).neq('photo_paths', '{}');
  if (error) return json({ error: error.message }, 500);
  let files = 0, notes = 0;
  for (const r of rows ?? []) {
    const paths = r.photo_paths ?? [];
    if (paths.length) {
      const { error: e1 } = await admin.storage.from('receipts').remove(paths);
      if (e1) continue;
      files += paths.length;
    }
    await admin.from('shop_receipts').update({ photo_paths: [], photo_expires_on: null }).eq('id', r.id);
    notes++;
  }
  return json({ ok: true, notes, files });
});
