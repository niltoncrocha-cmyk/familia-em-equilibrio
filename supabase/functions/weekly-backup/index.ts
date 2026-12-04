// Backup semanal: grava planilha (CSV) dos lançamentos e um JSON com os demais dados no bucket privado "backups".
// Agendado por pg_cron; autorizado pelo segredo guardado em app_secrets (verify_jwt desligado).
import { createClient } from 'npm:@supabase/supabase-js@2';

const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
const KIND = { normal: 'Normal', transfer: 'Transferência', card_bill: 'Pagamento de fatura', donation: 'Doação', investment: 'Aplicação/resgate' };

async function all(sb, table, family, cols, order) {
  const out = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await sb.from(table).select(cols).eq('family_id', family).order(order).range(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

// Leitor simples de CSV (aspas duplas, separador ';') usado só para conferir o backup depois de gravado.
function parseCsv(text) {
  const rows = []; let row = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += ch; }
    else if (ch === '"') inQ = true;
    else if (ch === ';') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur.replace(/\r$/, '')); rows.push(row); }
  return rows;
}

Deno.serve(async (req) => {
  const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
  const h = req.headers.get('x-cron-secret');
  const { data: sec } = await admin.from('app_secrets').select('value').eq('name', 'cron_secret').maybeSingle();
  if (!h || !sec?.value || sec.value !== h) return json({ error: 'Não autorizado.' }, 401);
  const stamp = new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10);
  const { data: fams } = await admin.from('families').select('id');
  const out = [];
  for (const f of fams ?? []) {
    try {
      const [tx, cats, accs] = await Promise.all([
        all(admin, 'transactions', f.id, 'id,occurred_on,description,amount,type,movement_kind,category_id,account_id,is_extraordinary,payment_method', 'occurred_on'),
        all(admin, 'categories', f.id, 'id,name,kind,cost_behavior', 'name'),
        all(admin, 'financial_accounts', f.id, 'id,name,account_type,balance,credit_limit,closing_day,due_day', 'name'),
      ]);
      const catName = new Map(cats.map((c) => [c.id, c.name])), accName = new Map(accs.map((a) => [a.id, a.name]));
      const rows = ['Data;Descrição;Valor;Tipo;Movimento;Categoria;Conta;Extraordinário'];
      for (const t of tx.slice().reverse()) {
        rows.push([t.occurred_on, t.description, Number(t.amount).toFixed(2).replace('.', ','), t.type === 'income' ? 'Receita' : 'Despesa',
          KIND[t.movement_kind ?? 'normal'] ?? t.movement_kind, catName.get(t.category_id) ?? '', accName.get(t.account_id) ?? '', t.is_extraordinary ? 'Sim' : ''].map(q).join(';'));
      }
      const csv = '﻿' + rows.join('\r\n');
      const [budgets, goals, invs, bills] = await Promise.all([
        all(admin, 'budgets', f.id, '*', 'month'), all(admin, 'family_goals', f.id, '*', 'created_at'),
        all(admin, 'investments', f.id, 'name,type,balance,amount_invested,updated_at', 'name'), all(admin, 'card_bills', f.id, 'account_id,due_date,closing_date,total_amount', 'due_date'),
      ]);
      const data = JSON.stringify({ gerado_em: new Date().toISOString(), categorias: cats, contas: accs, orcamentos: budgets, metas: goals, investimentos: invs, faturas: bills }, null, 1);
      const up1 = await admin.storage.from('backups').upload(`${f.id}/lancamentos-${stamp}.csv`, new Blob([csv], { type: 'text/csv;charset=utf-8' }), { upsert: true, contentType: 'text/csv;charset=utf-8' });
      const up2 = await admin.storage.from('backups').upload(`${f.id}/dados-${stamp}.json`, new Blob([data], { type: 'application/json' }), { upsert: true, contentType: 'application/json' });
      if (up1.error) throw up1.error;
      if (up2.error) throw up2.error;
      // Conferência: baixa o que foi gravado e compara com o banco (linhas e soma dos valores).
      const dl1 = await admin.storage.from('backups').download(`${f.id}/lancamentos-${stamp}.csv`);
      const dl2 = await admin.storage.from('backups').download(`${f.id}/dados-${stamp}.json`);
      if (dl1.error || dl2.error) throw new Error('Backup gravado mas não foi possível reler para conferir.');
      const parsed = parseCsv((await dl1.data.text()).replace(/^\uFEFF/, '')).filter((r) => r.length > 1).slice(1);
      const sumCsv = parsed.reduce((a, r) => a + (r[3] === 'Receita' ? 1 : -1) * Number(String(r[2]).replace(',', '.')), 0);
      const sumDb = tx.reduce((a, t) => a + (t.type === 'income' ? 1 : -1) * Number(t.amount), 0);
      const j = JSON.parse(await dl2.data.text());
      const verif = { linhas_csv: parsed.length, linhas_banco: tx.length, soma_confere: Math.abs(sumCsv - sumDb) < 0.01, json_ok: Array.isArray(j.categorias) && j.categorias.length === cats.length && Array.isArray(j.contas) && j.contas.length === accs.length };
      if (parsed.length !== tx.length || !verif.soma_confere || !verif.json_ok) throw new Error('Conferência do backup falhou: ' + JSON.stringify(verif));
      // Mantém só as 12 últimas cópias de cada tipo.
      const { data: files } = await admin.storage.from('backups').list(f.id, { limit: 200 });
      const names = (files ?? []).map((x) => x.name).sort().reverse();
      const old = [...names.filter((n) => n.startsWith('lancamentos-')).slice(12), ...names.filter((n) => n.startsWith('dados-')).slice(12)];
      if (old.length) await admin.storage.from('backups').remove(old.map((n) => `${f.id}/${n}`));
      out.push({ family: f.id, lancamentos: tx.length, csv_bytes: csv.length, removidos: old.length, conferencia: verif });
    } catch (e) { out.push({ family: f.id, error: String(e?.message || e) }); }
  }
  return json({ ok: true, out });
});
