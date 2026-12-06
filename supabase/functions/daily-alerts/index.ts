// Avisos no celular (Web Push): faturas que vencem em até 2 dias e resumo no dia 1º.
// Agendado por pg_cron (07:00 de Manaus); autorizado pelo segredo guardado em app_secrets (verify_jwt desligado).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const VAPID_PUBLIC = 'BKEOcEXSSBRAPlAf54f6c9aty6ZSKgM7FSJNMGF7AfbbYZdRmgBpLT8lBAkZBKvQfwF1LWUcrBda5RSPxY-2f6U';
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const money = (n) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const br = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);

Deno.serve(async (req) => {
  const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
  const h = req.headers.get('x-cron-secret');
  const { data: sec } = await admin.from('app_secrets').select('value').eq('name', 'cron_secret').maybeSingle();
  if (!h || !sec?.value || sec.value !== h) return json({ error: 'Não autorizado.' }, 401);
  const { data: vk } = await admin.from('app_secrets').select('value').eq('name', 'vapid_private').maybeSingle();
  if (!vk?.value) return json({ error: 'Chave de aviso não configurada.' }, 500);
  webpush.setVapidDetails('mailto:avisos@familia-em-equilibrio.app', VAPID_PUBLIC, vk.value);

  const today = new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10);
  const { data: subs } = await admin.from('push_subscriptions').select('id,family_id,endpoint,p256dh,auth');
  const byFam = new Map();
  for (const s of subs ?? []) (byFam.get(s.family_id) ?? byFam.set(s.family_id, []).get(s.family_id)).push(s);
  let sent = 0, removed = 0, failed = 0;
  const report = [];
  for (const [family, list] of byFam) {
    const msgs = [];
    const { data: bills } = await admin.from('card_bills').select('account_id,due_date,total_amount').eq('family_id', family).gte('due_date', today).lte('due_date', addDays(today, 2)).gt('total_amount', 0);
    if (bills?.length) {
      const { data: pays } = await admin.from('transactions').select('account_id,amount,occurred_on').eq('family_id', family).eq('movement_kind', 'card_bill').gte('occurred_on', addDays(today, -15));
      const { data: accs } = await admin.from('financial_accounts').select('id,name').eq('family_id', family);
      const nm = new Map((accs ?? []).map((a) => [a.id, String(a.name).replace(/\s*••••\s*/, ' ••')]));
      const due = bills.filter((b) => !(pays ?? []).some((p) => p.account_id === b.account_id && Math.abs(Number(p.amount) - Number(b.total_amount)) < 0.01));
      if (due.length) msgs.push({ title: 'Fatura perto do vencimento', body: due.map((b) => `${nm.get(b.account_id) ?? 'Cartão'} vence ${br(b.due_date)}: ${money(b.total_amount)}`).join('\n'), tag: 'faturas', go: 'cards', actions: [{ action: 'cards', title: 'Ver faturas' }, { action: 'transactions', title: 'Lançamentos' }] });
    }
    // Banco que precisa ser reconectado (ou parou de sincronizar há mais de 3 dias).
    const { data: cons } = await admin.from('bank_connections').select('institution,last_synced_at,item_status,sync_error').eq('family_id', family);
    const badBanks = (cons ?? []).filter((c) => /LOGIN_ERROR|OUTDATED|WAITING_USER|INVALID|CREDENTIALS|ERROR/.test(String(c.item_status ?? '').toUpperCase()) || /\b(401|403|404|410)\b/.test(String(c.sync_error ?? '')) || (c.last_synced_at && Date.now() - new Date(c.last_synced_at).getTime() > 3 * 864e5));
    if (badBanks.length) msgs.push({ title: 'Banco precisa ser reconectado', body: badBanks.map((c) => `${c.institution ?? 'Banco'}: refaça a autorização para voltar a receber lançamentos`).join('\n'), tag: 'banco', go: 'cards', actions: [{ action: 'cards', title: 'Abrir contas' }] });
    // Orçamento: avisa uma vez ao passar de 80% e uma vez ao passar de 100% no mês.
    const mStart = today.slice(0, 7) + '-01';
    const { data: bds } = await admin.from('budgets').select('id,category_id,amount,member_user_id,categories!budgets_category_id_fkey(name)').eq('family_id', family).eq('month', mStart);
    if (bds?.length) {
      const { data: tx } = await admin.from('transactions').select('category_id,member_user_id,amount').eq('family_id', family).eq('type', 'expense').in('movement_kind', ['normal', 'donation']).gte('occurred_on', mStart).lte('occurred_on', today);
      const { data: done } = await admin.from('budget_notices').select('budget_id,level').eq('month', mStart).in('budget_id', bds.map((b) => b.id));
      const seen = new Set((done ?? []).map((d) => d.budget_id + ':' + d.level));
      const lines = [];
      for (const b of bds) {
        const lim = Number(b.amount); if (!(lim > 0)) continue;
        const used = (tx ?? []).filter((t) => t.category_id === b.category_id && (!b.member_user_id || t.member_user_id === b.member_user_id)).reduce((a, t) => a + Number(t.amount), 0);
        const pct = used / lim * 100, level = pct >= 100 ? 100 : pct >= 80 ? 80 : 0;
        if (!level) continue;
        const nm = b.categories?.name ?? 'Categoria';
        for (const lv of level === 100 ? [80, 100] : [80]) {
          if (seen.has(b.id + ':' + lv)) continue;
          await admin.from('budget_notices').insert({ budget_id: b.id, month: mStart, level: lv });
          if (lv === level) lines.push(level === 100 ? `${nm} estourou: ${money(used)} de ${money(lim)}` : `${nm} em ${Math.round(pct)}%: ${money(used)} de ${money(lim)}`);
        }
      }
      if (lines.length) msgs.push({ title: 'Orçamento do mês', body: lines.join('\n'), tag: 'orcamento', go: 'budgets', actions: [{ action: 'budgets', title: 'Ver orçamentos' }, { action: 'transactions', title: 'Lançamentos' }] });
    }
    // Resumo semanal (domingo): gasto dos últimos 7 dias, maiores categorias, notas lidas e faturas da próxima semana.
    if (new Date(today + 'T12:00:00Z').getUTCDay() === 0) {
      const { data: wtx } = await admin.from('transactions').select('category_id,amount,occurred_on,receipt_id').eq('family_id', family).eq('type', 'expense').in('movement_kind', ['normal', 'donation']).gte('occurred_on', addDays(today, -13)).lte('occurred_on', today);
      const cut = addDays(today, -6);
      const cur = (wtx ?? []).filter((t) => t.occurred_on >= cut), prev = (wtx ?? []).filter((t) => t.occurred_on < cut);
      const sum = (l) => l.reduce((s, t) => s + Number(t.amount), 0);
      if (cur.length) {
        const { data: cats } = await admin.from('categories').select('id,name').eq('family_id', family);
        const cn = new Map((cats ?? []).map((c) => [c.id, c.name]));
        const by = new Map(); for (const t of cur) by.set(t.category_id, (by.get(t.category_id) ?? 0) + Number(t.amount));
        const top = [...by.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([id, v]) => `${cn.get(id) ?? 'Sem categoria'} ${money(v)}`).join(', ');
        const a1 = sum(cur), b1 = sum(prev), diff = b1 > 0 ? Math.round((a1 - b1) / b1 * 100) : null;
        const { data: nb } = await admin.from('card_bills').select('account_id,due_date,total_amount').eq('family_id', family).gte('due_date', addDays(today, 1)).lte('due_date', addDays(today, 7)).gt('total_amount', 0);
        let body = `Gasto da semana: ${money(a1)}${diff === null ? '' : ` (${diff >= 0 ? '+' : ''}${diff}% sobre a semana anterior)`}.\nMaiores: ${top}.`;
        const nn = cur.filter((t) => t.receipt_id).length; if (nn) body += `\n${nn} compra(s) com nota lida.`;
        if (nb?.length) body += `\nFaturas na próxima semana: ${nb.map((b) => br(b.due_date) + ' ' + money(b.total_amount)).join(', ')}.`;
        msgs.push({ title: 'Resumo da semana', body, tag: 'semana', go: 'months' });
      }
    }
    if (today.slice(8, 10) === '01') msgs.push({ title: 'Resumo do mês anterior pronto', body: 'Abra o app para ver quanto a família gastou e se a meta de 20% foi atingida.', tag: 'resumo', go: 'months', actions: [{ action: 'months', title: 'Ver meses' }, { action: 'plan', title: 'Planejamento' }] });
    report.push({ family, assinaturas: list.length, avisos: msgs.length });
    for (const m of msgs) for (const s of list) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(m));
        sent++;
      } catch (e) {
        if (e?.statusCode === 404 || e?.statusCode === 410) { await admin.from('push_subscriptions').delete().eq('id', s.id); removed++; } else failed++;
      }
    }
  }
  return json({ ok: true, sent, removed, failed, report });
});
