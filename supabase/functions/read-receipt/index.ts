// Lê a foto de uma nota/cupom fiscal com a API da Anthropic e devolve os dados em JSON.
// Segredo necessário (Supabase → Edge Functions → Secrets): ANTHROPIC_API_KEY. A foto não é guardada.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const MODEL = Deno.env.get('RECEIPT_MODEL') || 'claude-haiku-5-5';

const PROMPT = `Leia este cupom/nota fiscal brasileira (NFC-e/DANFE) e responda SOMENTE com um JSON válido, sem texto antes ou depois, neste formato:
{"store": "nome do estabelecimento (ou null)", "date": "AAAA-MM-DD da emissão (ou null)", "total_paid": número valor pago, "discount_total": número desconto total dos itens (0 se não houver), "payment": "credito"|"debito"|"pix"|"dinheiro"|"voucher"|"outro", "access_key": "chave de acesso de 44 dígitos sem espaços (ou null)", "items": [{"code": "código ou null", "description": "descrição como impressa", "quantity": número, "unit": "UN|KG|...", "unit_price": número, "discount": número do desconto desse item (0 se não houver), "total": número valor final do item já com desconto}]}
Regras: use ponto como separador decimal; os descontos aparecem como linhas "desconto -X" logo abaixo do item: aplique ao item acima; NÃO inclua CPF, nome do consumidor, endereço do cliente nem dados do cartão; se algum campo estiver ilegível use null; não invente itens.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const sb = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_ANON_KEY'), {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: u, error: ue } = await sb.auth.getUser();
    if (ue || !u?.user) return json({ error: 'Não autenticado.' }, 401);
    const { data: fm } = await sb.from('family_members').select('family_id').eq('user_id', u.user.id).eq('active', true).maybeSingle();
    if (!fm) return json({ error: 'Usuário sem família vinculada.' }, 400);

    // Chave: segredo da função ou, se não houver, a guardada em app_secrets (lida só pelo servidor).
    let apiKey = (Deno.env.get('ANTHROPIC_API_KEY') ?? '').trim();
    if (!apiKey) {
      const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
      const { data: sec } = await admin.from('app_secrets').select('value').eq('name', 'anthropic_api_key').maybeSingle();
      apiKey = (sec?.value ?? '').trim();
    }
    if (!apiKey) return json({ error: 'A chave da Anthropic ainda não foi configurada no servidor.' }, 500);

    const reqBody = await req.json();
    // Aceita várias fotos da mesma nota (ex.: topo com os itens e rodapé com o QR code).
    const imgs = (Array.isArray(reqBody.images) ? reqBody.images : [{ data: reqBody.image, media_type: reqBody.media_type }])
      .filter((x) => x && typeof x.data === 'string' && x.data.length > 100).slice(0, 4);
    if (!imgs.length) return json({ error: 'Envie a foto da nota.' }, 400);
    if (imgs.reduce((s, x) => s + x.data.length, 0) > 12_000_000) return json({ error: 'Fotos muito grandes.' }, 413);
    const imgBlocks = imgs.map((x) => ({ type: 'image', source: { type: 'base64', media_type: ['image/jpeg', 'image/png', 'image/webp'].includes(x.media_type) ? x.media_type : 'image/jpeg', data: x.data } }));

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4000,
        messages: [{ role: 'user', content: [
          ...imgBlocks,
          { type: 'text', text: (imgs.length > 1 ? 'As ' + imgs.length + ' imagens são partes da MESMA nota (por exemplo topo e rodapé): junte tudo, sem repetir itens.\n' : '') + PROMPT },
        ] }],
      }),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: `A leitura falhou (${r.status}): ${String(body?.error?.message || '').slice(0, 160)}` }, 502);
    const text = (body.content ?? []).map((c) => c.text ?? '').join('');
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return json({ error: 'Não consegui entender a nota. Tente uma foto mais nítida.' }, 422);
    let data;
    try { data = JSON.parse(m[0]); } catch (_) { return json({ error: 'A leitura veio incompleta. Tente de novo com a nota inteira na foto.' }, 422); }

    const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
    const items = (Array.isArray(data.items) ? data.items : []).slice(0, 300).map((i) => ({
      code: i.code ? String(i.code).slice(0, 40) : null,
      description: String(i.description ?? '').slice(0, 160),
      quantity: num(i.quantity), unit: i.unit ? String(i.unit).slice(0, 8) : null,
      unit_price: num(i.unit_price), discount: num(i.discount) ?? 0, total: num(i.total),
    })).filter((i) => i.description);
    const sum = items.reduce((s, i) => s + (i.total ?? 0), 0);
    const total = num(data.total_paid);
    const key = String(data.access_key ?? '').replace(/\D/g, '');
    return json({
      store: data.store ? String(data.store).slice(0, 80) : null,
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(data.date ?? '')) ? data.date : null,
      total, discount_total: num(data.discount_total) ?? 0,
      payment: ['credito', 'debito', 'pix', 'dinheiro', 'voucher', 'outro'].includes(data.payment) ? data.payment : 'outro',
      access_key: key.length === 44 ? key : null,
      items, items_sum: Math.round(sum * 100) / 100,
      matches: total != null && Math.abs(sum - total) < 0.06,
      photos: imgs.length,
      usage: body.usage ?? null,
    });
  } catch (e) {
    return json({ error: String(e?.message || e) }, 500);
  }
});
