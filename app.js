/* Família em Equilíbrio — MVP inicial
 * Configure SUPABASE_URL e SUPABASE_ANON_KEY após criar o projeto Supabase.
 * Nunca coloque service_role key neste arquivo.
 */
const SUPABASE_URL = 'https://tyorbdvljblcctofbmoz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ZvcNb-7G4TqCmLxqZTE04Q_9jgMShVM';
const configured = SUPABASE_URL.startsWith('https://') && !SUPABASE_URL.includes('COLE_AQUI') && !SUPABASE_ANON_KEY.includes('COLE_AQUI');
const $ = id => document.getElementById(id);
let HIDE=false;try{HIDE=localStorage.getItem('hide_values')==='1'}catch(_){}
const money = n => HIDE?'R$ ••••':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(n)||0);
const today = () => new Date().toISOString().slice(0,10);
const month = () => today().slice(0,7);
const monthName = new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric'}).format(new Date());
let client=null, session=null, family=null, members=[], categories=[], accounts=[], transactions=[], budgets=[], connections=[], reviews=[], aliases=[], history=[], investments=[], cardBills=[];
const fallbackCategories = [
 ['Moradia','expense','fixed'],['Alimentação','expense','variable'],['Supermercado','expense','variable'],['Restaurantes e delivery','expense','variable'],['Transporte e combustível','expense','variable'],['Saúde e farmácia','expense','variable'],['Educação','expense','fixed'],['Lazer','expense','variable'],['Vestuário','expense','variable'],['Assinaturas','expense','fixed'],['Contas da casa','expense','fixed'],['Impostos e taxas','expense','fixed'],['Outros gastos','expense','variable'],['Salário','income','income'],['Renda extra','income','income'],['Investimentos e rendimentos','income','income'],['Outras receitas','income','income']
];
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),Math.max(2600,msg.length*70))}
function message(id,msg){$(id).textContent=msg}
function showAuth(){ $('authView').classList.remove('hidden');$('appView').classList.add('hidden'); if(!configured)$('configNotice').classList.remove('hidden') }
function showApp(){ $('authView').classList.add('hidden');$('appView').classList.remove('hidden');renderMonthPicker(); }
function openDialog(id){$(id).showModal()}
function closeDialog(id){$(id).close()}
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeDialog(b.dataset.close)));
function navigate(page){document.querySelectorAll('.page').forEach(p=>p.classList.add('hidden'));$(page+'Page').classList.remove('hidden');document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.page===page));$('pageTitle').textContent=({dashboard:'Visão geral',transactions:'Lançamentos',cards:'Contas e cartões',budgets:'Orçamentos',insights:'Vilões financeiros',investments:'Investimentos',months:'Meses e comparativo',evolution:'Evolução do ano',prices:'Preços e notas',adjust:'Plano de ajuste',business:'Ideias de negócio',family:'Família',plan:'Planejamento'})[page]||'Visão geral';if(page==='insights')renderInsights();if(page==='evolution')renderEvolution();if(page==='prices')renderPrices();if(page==='adjust')renderAdjust();if(page==='business')renderBusiness()}
document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.page)));
document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.goto)));
$('quickAdd').onclick=$('newTransaction').onclick=()=>{prepareTransactionForm();openDialog('transactionDialog')};$('newAccount').onclick=()=>{prepareMemberSelect('accountOwner');openDialog('accountDialog')};$('newBudget').onclick=()=>{prepareBudgetForm();openDialog('budgetDialog')};$('logoutBtn').onclick=async()=>{if(client)await client.auth.signOut();session=null;showAuth()};
$('authForm').addEventListener('submit',async e=>{e.preventDefault();if(!configured){message('authMessage','Configure primeiro a URL e a chave pública do Supabase no app.js.');return}const {data,error}=await client.auth.signInWithPassword({email:$('authEmail').value,password:$('authPassword').value});if(error){message('authMessage',error.message);return}session=data.session;await boot()});
$('signupBtn').onclick=async()=>{if(!configured){message('authMessage','Configure primeiro a URL e a chave pública do Supabase no app.js.');return}const {data,error}=await client.auth.signUp({email:$('authEmail').value,password:$('authPassword').value});if(error){message('authMessage',error.message);return}message('authMessage',data.session?'Acesso criado. Entre para continuar.':'Acesse seu e-mail para confirmar o cadastro e depois entre.');};
async function boot(){showApp();$('sideUser').textContent=session.user.email;try{await loadFamily();await loadAll();goParam()}catch(e){toast('Não foi possível carregar os dados: '+e.message)}}
async function loadFamily(){let {data,error}=await client.from('family_members').select('family_id,role,display_name').eq('user_id',session.user.id).eq('active',true).maybeSingle();if(error)throw error;if(!data){$('familyInfo').innerHTML='<p class="muted">Seu usuário ainda não está vinculado a uma família. Execute a função de configuração inicial descrita no README ou peça ao administrador para concluir o cadastro.</p>';return}family=data.family_id;}
// Busca em páginas de 1.000 linhas (o servidor limita cada resposta), até 10.000 lançamentos.
async function pageAll(q){const out=[];for(let from=0;from<10000;from+=1000){const{data,error}=await q().range(from,from+999);if(error)return{data:out,error};out.push(...(data||[]));if(!data||data.length<1000)break}return{data:out,error:null}}
async function loadAll(){if(!family){renderFamily();return}const [m,c,a,t,b,cn,rv,al,hs,iv]=await Promise.all([
 client.from('family_members').select('user_id,display_name,role').eq('family_id',family).eq('active',true),
 client.from('categories').select('*').or(`family_id.eq.${family},family_id.is.null`).order('name'),
 client.from('financial_accounts').select('*').eq('family_id',family).eq('active',true).order('name'),
 pageAll(()=>client.from('transactions').select('*,categories!transactions_category_id_fkey(name,kind),family_members!transactions_family_member_fkey(display_name),financial_accounts!transactions_account_id_fkey(name)').eq('family_id',family).gte('occurred_on',new Date(Date.now()-760*864e5).toISOString().slice(0,10)).order('occurred_on',{ascending:false}).order('id')),
 client.from('budgets').select('*,categories(name)').eq('family_id',family).eq('month',month()+'-01'),
 client.from('bank_connections').select('id,institution,last_synced_at,item_status,sync_error,status_checked_at').eq('family_id',family).order('created_at'),
 client.from('bank_import_review').select('*').eq('family_id',family).eq('review_status','pending').order('transaction_date',{ascending:false}).limit(200),
 client.from('family_aliases').select('id,name').eq('family_id',family).order('name'),
 pageAll(()=>client.from('transactions').select('id,account_id,description,counterparty,amount,type,category_id,movement_kind,occurred_on,source,is_extraordinary,installment_number,installment_total,created_at').eq('family_id',family).order('occurred_on',{ascending:false}).order('id')),
 client.from('investments').select('*').eq('family_id',family).order('balance',{ascending:false})
 ]);for(const r of [m,c,a,t,b])if(r.error)throw r.error;members=m.data||[];categories=c.data||[];accounts=a.data||[];transactions=t.data||[];budgets=b.data||[];connections=cn.error?[]:(cn.data||[]);reviews=rv.error?[]:(rv.data||[]);aliases=al.error?[]:(al.data||[]);history=hs.error?[]:(hs.data||[]);investments=iv.error?[]:(iv.data||[]);renderAll()}
function loadBills(){if(!client||!family)return;client.from('card_bills').select('*').eq('family_id',family).order('due_date',{ascending:false}).then(r=>{if(r.error)return;cardBills=r.data||[];renderInvestments();renderExtras();client.from('bank_import_review').select('external_transaction_id').eq('family_id',family).eq('bank_status','pending').limit(2000).then(p=>{if(p.error)return;pendIds=new Set((p.data||[]).map(x=>x.external_transaction_id));renderExtras()})})}
let pendIds=new Set();let dismissed={};
function loadDismissals(){if(!client||!family)return;client.from('recurring_dismissals').select('rkey,created_at').eq('family_id',family).then(r=>{if(r.error)return;dismissed=Object.fromEntries((r.data||[]).map(x=>[x.rkey,x.created_at]));renderExtras()})}
function renderAll(){loadBills();loadDismissals();renderMonthPicker();snapshotInvestments();autoSync();renderMonths();renderWealth();renderInvestments();renderAliases();renderDashboard();renderTransactions();renderAccounts();renderBudgets();renderFamily();fillCategories();renderBank();renderExtras();loadGoals();loadFiles()}
const PM={pix:'Pix',cartao_credito:'Cartão de crédito',cartao_debito:'Cartão de débito',boleto:'Boleto',ted_doc:'TED/DOC',dinheiro:'Dinheiro',voucher:'Vale-alimentação (VR)',outro:'Outro'};
const KIND={normal:'Despesa ou receita normal',transfer:'Transferência entre contas da família',card_bill:'Pagamento de fatura do cartão',donation:'Doação / oferta (conta como despesa)',investment:'Aplicação / resgate de investimento'};
const catName=t=>t.categories?.name||((t.movement_kind||'normal')==='donation'?'Doações e ofertas':'Sem categoria');
// Entram em receitas, despesas, orçamento e vilões: movimentos normais e doações. Transferências entre contas da família e pagamentos de fatura ficam à parte.
let viewMonth=null;const vmonth=()=>viewMonth||month();
function monthTx(){return transactions.filter(t=>String(t.occurred_on).slice(0,7)===vmonth()&&['normal','donation'].includes(t.movement_kind||'normal'))}
function renderDashboard(){const ts=monthTx(),income=ts.filter(t=>t.type==='income').reduce((s,t)=>s+Number(t.amount),0),expense=ts.filter(t=>t.type==='expense').reduce((s,t)=>s+Number(t.amount),0),variable=ts.filter(t=>t.type==='expense'&&t.cost_behavior!=='fixed').reduce((s,t)=>s+Number(t.amount),0);const other=transactions.filter(t=>String(t.occurred_on).slice(0,7)===vmonth()&&['transfer','card_bill','investment'].includes(t.movement_kind)),sumK=(k,ty)=>other.filter(t=>t.movement_kind===k&&(!ty||t.type===ty)).reduce((s,t)=>s+Number(t.amount),0),parts=[];if(other.some(t=>t.movement_kind==='transfer'))parts.push(`Transferências entre contas da família: saíram ${money(sumK('transfer','expense'))} e entraram ${money(sumK('transfer','income'))}`);if(sumK('card_bill'))parts.push(`Faturas de cartão pagas: ${money(sumK('card_bill'))}`);if(other.some(t=>t.movement_kind==='investment'))parts.push(`Investimentos: aplicados ${money(sumK('investment','expense'))} e resgatados ${money(sumK('investment','income'))}`);{const extra=ts.filter(t=>t.type==='expense'&&t.is_extraordinary).reduce((s,t)=>s+Number(t.amount),0),rec=expense-extra,tgt=income*.2,gap=tgt-(income-rec),el=$('goalGap'),xl=$('extraLine');
if(xl)xl.textContent=extra?`Despesas: ${money(rec)} recorrentes + ${money(extra)} extraordinárias (compras pontuais).`:'';
if(el)el.innerHTML=!income?'Sem receitas no mês':gap>0?`Reduza <b>${money(gap)}</b> para bater a meta${extra?' (sem contar os extraordinários)':''}`:`Meta batida: sobram <b>${money(-gap)}</b> acima dos 20%${extra?' (sem contar os extraordinários)':''}`;const cardIds=new Set(accounts.filter(x=>x.account_type==='credit_card').map(x=>x.id)),mk=month(),cm=history.filter(t=>cardIds.has(t.account_id)&&t.type==='expense'&&['normal','donation'].includes(t.movement_kind||'normal')&&String(t.occurred_on).slice(0,7)===mk),cmv=cm.reduce((s,t)=>s+Number(t.amount),0),cp=reviews.filter(r=>cardIds.has(r.account_id)&&r.suggested_type!=='income'&&r.suggested_movement!=='card_bill'&&autoKind(r)!=='card_bill'&&String(r.transaction_date).slice(0,7)===mk),cpv=cp.reduce((s,r)=>s+Number(r.amount),0),cmEl=$('cardMonth');if(cmEl)cmEl.innerHTML=cardIds.size?`<b>Cartão de crédito no mês:</b> ${money(cmv)} já classificados (${cm.length})${cp.length?` · <b>${money(cpv)}</b> aguardando sua classificação em ${cp.length} compra(s) — vá em Contas e cartões para aprovar`:''}`:'';ld=history.filter(t=>cardIds.has(t.account_id)).map(t=>String(t.occurred_on)).sort().pop(),cn=$('cardNote');if(cn)cn.textContent=cardIds.size&&ld&&(Date.now()-new Date(ld+'T12:00:00'))/864e5>5?`Atenção: o banco ainda não enviou compras do cartão de crédito depois de ${formatDate(ld)}. As despesas do mês podem estar incompletas; lance manualmente as compras que faltam.`:''}
 if($('otherMovements'))$('otherMovements').textContent=parts.length?'Fora de receitas e despesas: '+parts.join(' · '):'';
$('incomeTotal').textContent=money(income);$('expenseTotal').textContent=money(expense);$('balanceTotal').textContent=money(income-expense);$('balanceTotal').className=income-expense>=0?'positive':'negative';$('variableTotal').textContent=money(variable);
 const groups={};ts.filter(t=>t.type==='expense').forEach(t=>{let n=catName(t);groups[n]=(groups[n]||0)+Number(t.amount)});const sorted=Object.entries(groups).sort((a,b)=>b[1]-a[1]);$('categoryBreakdown').innerHTML=sorted.length?sorted.slice(0,7).map(([n,v])=>`<div class="bar-row"><span>${esc(n)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(2,v/Math.max(...sorted.map(x=>x[1]))*100)}%"></div></div><strong>${money(v)}</strong></div>`).join(''):'Ainda não há lançamentos neste mês.';
 const recent=ts.slice(0,6);$('recentList').innerHTML=recent.length?recent.map(txRow).join(''):'Nenhum lançamento registrado.';const target=variable*.2;$('assistantSummary').textContent=variable?`Até agora, as despesas variáveis somam ${money(variable)}. A referência de economia de 20% representa ${money(target)}. Continue registrando as compras para identificar oportunidades reais.`:'Assim que houver movimentações, mostraremos os principais gastos, variações e oportunidades de economia.'}
// Parcela no texto da descrição (ex.: "VIVO GO PARC 10/21", "ANUIDADE TIT-PARC 09/12"): mostra "parcela 10/21 · faltam 11".
function parcelTag(d){const m=String(d||'').match(/PARC(?:ELA)?\.?\s*(\d{1,2})\s*\/\s*(\d{1,2})/i)||String(d||'').match(/\b(\d{1,2})\/(\d{1,2})\s*$/);if(!m)return '';const n=+m[1],t=+m[2];if(!n||!t||n>t||t>99)return '';return ` · <b>parcela ${n}/${t}</b>${t>n?' (faltam '+(t-n)+')':' (última)'}`}
const instOfTx=t=>(t&&t.installment_total>1&&t.installment_number>=1&&t.installment_number<=t.installment_total)?[t.installment_number,t.installment_total]:null;
function txRow(t){return `<div class="tx-row"><div><strong>${esc(t.description)}</strong><small>${esc(t.categories?.name||'Sem categoria')} · ${esc(memberName(t.member_user_id))} · ${formatDate(t.occurred_on)}${t.awaiting_bank?' · <b style="color:#a8741a">aguardando banco</b>':''}${instOfTx(t)&&!parcelTag(t.description)?` · parcela ${instOfTx(t)[0]}/${instOfTx(t)[1]}`:parcelTag(t.description)}</small></div><strong class="${t.type==='income'?'positive':'negative'}">${t.type==='income'?'+':'−'} ${money(t.amount)}</strong></div>`}
function fillCategoryFilter(){const el=$('categoryFilter');if(!el)return;const cur=el.value||'all',opt=c=>`<option value="${c.id}">${esc(c.name)}</option>`;el.innerHTML='<option value="all">Todas as categorias</option><option value="__none__">⚠ Sem categoria</option><optgroup label="Despesas">'+categories.filter(c=>c.kind==='expense').map(opt).join('')+'</optgroup><optgroup label="Receitas">'+categories.filter(c=>c.kind==='income').map(opt).join('')+'</optgroup>';if([...el.options].some(o=>o.value===cur))el.value=cur}
let recatMode=false;function renderTransactions(){fillCategoryFilter();renderRecatBar();const q=($('searchTransactions')?.value||'').toLowerCase(),f=$('typeFilter')?.value||'all';const cf=$('categoryFilter')?$('categoryFilter').value:'all';const isKind=['transfer','card_bill','donation','investment'].includes(f);const list=transactions.filter(t=>(f==='all'||(isKind?t.movement_kind===f:(t.type===f&&['normal','donation'].includes(t.movement_kind||'normal'))))&&(cf==='all'||(cf==='__none__'?(!t.category_id&&['normal','donation'].includes(t.movement_kind||'normal')):t.category_id===cf))&&(`${t.description} ${t.categories?.name||''}`).toLowerCase().includes(q));$('transactionsList').innerHTML=list.length?`<table class="data-table"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Responsável</th><th>Pagamento</th><th>Valor</th></tr></thead><tbody>${list.map(t=>`<tr><td>${formatDate(t.occurred_on)}</td><td>${recatMode&&['normal','donation'].includes(t.movement_kind||'normal')?`<input class="rc-name" data-tx="${t.id}" value="${esc(t.description)}" maxlength="120" style="width:100%;min-width:140px">`:esc(t.description)}${(t.movement_kind||'normal')!=='normal'?`<br><small class="muted">${esc(KIND[t.movement_kind])}</small>`:''}<br>${fileBtns(t.id)}</td><td>${recatMode&&['normal','donation'].includes(t.movement_kind||'normal')?`<select class="rc-cat" data-tx="${t.id}" data-type="${t.type}"><option value="">— sem categoria —</option>${catOptions(t.type,t.category_id)}</select>`:esc(t.categories?.name||'—')}</td><td>${esc(t.family_members?.display_name||'—')}</td><td>${esc(t.payment_method?PM[t.payment_method]||t.payment_method:'—')}<br><small class="muted">${esc(t.financial_accounts?.name||'')}</small></td><td class="${t.type==='income'?'positive':'negative'}">${money(t.amount)}${t.is_extraordinary&&!recatMode?'<br><small class="muted">extraordinário</small>':''}${recatMode&&t.type==='expense'&&['normal','donation'].includes(t.movement_kind||'normal')?`<br><label class="tiny"><input type="checkbox" class="rc-extra" data-tx="${t.id}"${t.is_extraordinary?' checked':''}> extraordinário</label>`:''}${recatMode?`<br><button class="secondary compact" type="button" data-del="${t.id}">Excluir</button>`:''}</td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Nenhum lançamento encontrado.</div>'}
function renderAccounts(){$('accountsList').innerHTML=accounts.length?accounts.map(a=>`<article class="account-card"><div class="type-icon">${a.account_type==='credit_card'?'▤':'◫'}</div><h3>${esc(a.name)}</h3><p>${a.account_type==='credit_card'?'Cartão de crédito':a.account_type==='debit_card'?'Cartão de débito':a.account_type==='bank_account'?'Conta bancária':a.account_type==='pix'?'Pix':'Dinheiro'} · ${a.scope==='shared'?'Compartilhado':'Individual'}</p><p>${esc(a.owner_name||'Uso familiar')}${a.credit_limit?` · Limite ${money(a.credit_limit)}`:''}</p>${a.balance!=null?`<p><strong>${a.account_type==='credit_card'?'Em aberto':'Saldo'}: ${money(a.balance)}</strong>${a.balance_updated_at?` <small class="muted">· ${new Date(a.balance_updated_at).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small>`:''}</p>`:''}</article>`).join(''):'<div class="panel empty-state">Nenhuma conta ou cartão cadastrado. Adicione os meios de pagamento utilizados pela família.</div>'}
function renderBudgets(){const spend=monthTx().filter(t=>t.type==='expense');const usedOf=b=>spend.filter(t=>t.category_id===b.category_id&&(!b.member_user_id||t.member_user_id===b.member_user_id)).reduce((s,t)=>s+Number(t.amount),0);const plan=budgets.reduce((s,b)=>s+Number(b.amount),0),real=budgets.reduce((s,b)=>s+usedOf(b),0),diff=plan-real;const bs=$('budgetSummary');if(bs)bs.innerHTML=budgets.length?`<div class="panel" style="margin-bottom:12px"><div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:space-between"><div><small class="muted">Orçamento planejado</small><br><strong>${money(plan)}</strong></div><div><small class="muted">Realizado</small><br><strong>${money(real)}</strong></div><div><small class="muted">${diff>=0?'Economia':'Excedido'}</small><br><strong style="color:${diff>=0?'#1d5a43':'#b64d43'}">${money(Math.abs(diff))}</strong></div></div><small class="muted">${plan?Math.round(real/plan*100):0}% do planejado utilizado nas categorias com limite</small></div>`:'';$('budgetsList').innerHTML=budgets.length?budgets.map(b=>{const used=spend.filter(t=>t.category_id===b.category_id&&(!b.member_user_id||t.member_user_id===b.member_user_id)).reduce((s,t)=>s+Number(t.amount),0),pct=Math.min(100,used/Number(b.amount)*100);return `<div class="budget-item"><div class="budget-meta"><div><strong>${esc(b.categories?.name||'Categoria')}</strong><br><small>${esc(b.member_user_id?memberName(b.member_user_id):'Família inteira')}</small></div><div><strong>${money(used)} / ${money(b.amount)}</strong></div></div><div class="budget-progress"><span style="width:${pct}%;background:${pct>=100?'#b64d43':pct>=80?'#c5a45b':'#1d5a43'}"></span></div></div>`}).join(''):'<div class="panel empty-state">Defina limites para acompanhar o orçamento familiar.</div>'}
function renderInsights(){const spend=monthTx().filter(t=>t.type==='expense'),groups={};spend.forEach(t=>{const n=catName(t);groups[n]=(groups[n]||0)+Number(t.amount)});const sorted=Object.entries(groups).sort((a,b)=>b[1]-a[1]),tot=spend.reduce((s,t)=>s+Number(t.amount),0),box=$('insightsContent');box.className='panel'+(sorted.length?'':' empty-state');
  box.innerHTML=sorted.length?`<h3 style="margin:0 0 4px">Maiores categorias de despesas</h3><p class="tiny muted" style="margin:0 0 14px">Total do mês: <b>${money(tot)}</b></p>${sorted.map(([n,v],i)=>{const p=tot?v/tot*100:0;return`<div class="vil-row"><div class="vil-top"><span class="vil-rank">${i+1}</span><span class="vil-name">${esc(n)}</span><strong class="vil-val">${money(v)}</strong></div><div class="vil-bar"><div class="bar-track"><div class="bar-fill" style="width:${p.toFixed(1)}%"></div></div><small>${Math.round(p)}%</small></div></div>`}).join('')}`:'Registre despesas para começarmos a identificar os maiores gastos.'}
function renderFamily(){if(!family){$('familyInfo').innerHTML='<div class="notice">Antes de usar o painel, crie o núcleo familiar. Depois, na próxima etapa, adicionaremos o convite seguro de Graziela e Izadora.</div><form id="createFamilyForm" class="form-grid"><label>Nome da família<input id="familyName" required value="Família Rocha"></label><label>Seu nome<input id="familyDisplayName" required value="" placeholder="Seu nome"></label><div class="span-2"><button class="primary" type="submit">Criar núcleo familiar</button></div></form>';const form=$('createFamilyForm');form.onsubmit=async e=>{e.preventDefault();const {error}=await client.rpc('create_my_family',{family_name:$('familyName').value,my_display_name:$('familyDisplayName').value});if(error){toast(error.message);return}await loadFamily();await loadAll();toast('Núcleo familiar criado.')};return;} $('familyInfo').innerHTML=members.length?members.map(m=>`<div class="family-member"><div class="avatar">${esc((m.display_name||'?').slice(0,1).toUpperCase())}</div><div><strong>${esc(m.display_name||'Integrante')}</strong><br><small class="muted">${m.role==='owner'?'Administrador familiar':m.role==='admin'?'Administrador':'Integrante'}</small></div></div>`).join(''):'<p class="muted">Nenhum integrante vinculado.</p>'}
function fillCategories(){const expense=categories.filter(c=>c.kind==='expense');const income=categories.filter(c=>c.kind==='income');$('txCategory').innerHTML=catOptions($('txType').value);$('budgetCategory').innerHTML=expense.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}
function prepareMemberSelect(id,includeFamily=false){$(id).innerHTML=(includeFamily?'<option value="">Família inteira</option>':'')+members.map(m=>`<option value="${m.user_id}">${esc(m.display_name)}</option>`).join('')}
function prepareTransactionForm(){$('txDate').value=today();$('txAmount').value='';$('txDescription').value='';$('txNotes').value='';prepareMemberSelect('txMember');$('txAccount').innerHTML='<option value="">Não informado</option>'+accounts.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('');$('txKind').value='normal';$('txMethod').value='';fillCategories()}
function prepareBudgetForm(){$('budgetMonth').value=month();prepareMemberSelect('budgetMember',true);fillCategories()}
$('txType').onchange=()=>{$('txCategory').innerHTML=catOptions($('txType').value)};
$('transactionForm').onsubmit=async e=>{e.preventDefault();try{const category=categories.find(c=>c.id===$('txCategory').value);const payload={family_id:family,type:$('txType').value,amount:Number($('txAmount').value),description:$('txDescription').value.trim(),category_id:$('txCategory').value||null,occurred_on:$('txDate').value,member_user_id:$('txMember').value||session.user.id,account_id:$('txAccount').value||null,notes:$('txNotes').value.trim()||null,cost_behavior:category?.cost_behavior||'variable',created_by:session.user.id,movement_kind:$('txKind').value,payment_method:$('txMethod').value||null};if(payload.movement_kind!=='normal')payload.category_id=null;const {error}=await client.from('transactions').insert(payload);if(error)throw error;closeDialog('transactionDialog');await loadAll();toast('Lançamento salvo com sucesso.')}catch(err){message('txMessage',err.message)}};
$('accountForm').onsubmit=async e=>{e.preventDefault();try{const owner=members.find(m=>m.user_id===$('accountOwner').value);const {error}=await client.from('financial_accounts').insert({family_id:family,name:$('accountName').value.trim(),account_type:$('accountType').value,owner_user_id:owner?.user_id||null,owner_name:owner?.display_name||null,scope:$('accountScope').value,credit_limit:Number($('accountLimit').value)||null,created_by:session.user.id});if(error)throw error;closeDialog('accountDialog');await loadAll();toast('Conta ou cartão cadastrado.')}catch(err){message('accountMessage',err.message)}};
$('budgetForm').onsubmit=async e=>{e.preventDefault();try{const budgetPayload={family_id:family,category_id:$('budgetCategory').value,amount:Number($('budgetAmount').value),member_user_id:$('budgetMember').value||null,month:$('budgetMonth').value+'-01',created_by:session.user.id};let existingQuery=client.from('budgets').select('id').eq('family_id',family).eq('category_id',budgetPayload.category_id).eq('month',budgetPayload.month);existingQuery=budgetPayload.member_user_id?existingQuery.eq('member_user_id',budgetPayload.member_user_id):existingQuery.is('member_user_id',null);const {data:existing,error:findError}=await existingQuery.maybeSingle();if(findError)throw findError;const result=existing?.id?await client.from('budgets').update({amount:budgetPayload.amount}).eq('id',existing.id):await client.from('budgets').insert(budgetPayload);if(result.error)throw result.error;closeDialog('budgetDialog');await loadAll();toast('Limite de orçamento salvo.')}catch(err){message('budgetMessage',err.message)}};
$('searchTransactions').oninput=renderTransactions;$('typeFilter').onchange=renderTransactions;$('categoryFilter').onchange=renderTransactions;
function memberName(id){return members.find(m=>m.user_id===id)?.display_name||'Integrante'}
function formatDate(d){return new Intl.DateTimeFormat('pt-BR').format(new Date(d+'T12:00:00'))}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
/* ---- Conexão bancária (MeuPluggy / Pluggy) ---- */
function accountName(id){return accounts.find(a=>a.id===id)?.name||'Conta importada'}
function catOptions(type,sel){return categories.filter(c=>c.kind===(type==='income'?'income':'expense')).map(c=>`<option value="${c.id}"${c.id===sel?' selected':''}>${esc(c.name)}</option>`).join('')+'<option value="__new__">＋ Nova categoria…</option>'}

// Aprendizado pelo histórico: lançamentos parecidos já classificados sugerem categoria e tipo de movimento.
const STOP=new Set(['pix','compra','cartao','debito','credito','pagamento','pgto','transferencia','transf','recebida','recebido','enviada','enviado','com','para','por','ltda','eireli','sa','the','nubank','bradesco']);
function words(s){s=String(s||'');const pm=s.match(/\bDES:?\s+(.+?)\s+\d{1,2}\/\d{2}\b/i);if(pm)s=pm[1];return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!STOP.has(w))}
let learnMap=null,learnSize=-1;
function learn(){if(learnMap&&learnSize===history.length)return learnMap;learnMap={};learnSize=history.length;
  for(const h of history){const cat=h.category_id||null,kind=h.movement_kind||'normal';if(!cat&&kind==='normal')continue;
    const w=words(h.description);
    for(let n=1;n<=3&&n<=w.length;n++){const k=n+':'+w.slice(0,n).join(' ');const e=learnMap[k]||(learnMap[k]={n:0,cats:{},kinds:{}});e.n++;if(cat)e.cats[cat]=(e.cats[cat]||0)+1;e.kinds[kind]=(e.kinds[kind]||0)+1}}
  return learnMap}
function suggestFor(r){const m=learn();const w=words(r.description);
  for(let n=Math.min(3,w.length);n>=1;n--){const e=m[n+':'+w.slice(0,n).join(' ')];if(!e||(n===1&&(e.n<2||w[0].length<5)))continue;
    const top=o=>Object.entries(o).sort((x,y)=>y[1]-x[1])[0];const c=top(e.cats),k=top(e.kinds);
    return {cat:c?c[0]:null,kind:k?k[0]:'normal',count:e.n}}
  return null}
// Aviso de duplicidade: lançamento manual (ou de nota) com mesmo valor e data próxima (até 2 dias).
// Reconhecimento pelo texto da descrição (vale também para itens que já estavam na fila e têm prioridade sobre o histórico).
function autoKind(r){const n=String(r.description||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(/(pagamento|pgto|pag)\s*(de\s*)?fatura|fatura\s*(do\s*)?cart|pagamento recebido|pagamento efetuado/.test(n))return 'card_bill';
  if(/rend\w*[\s.]*facil|aplicacao\s*automatica|resgate\s*automatico|aplic\w*\s*(em\s*|de\s*)?(auto|invest|cdb|fundo|poupanca)|resg\w*\s*(em\s*|de\s*)?(auto|invest|cdb|fundo|poupanca)|\b(apl|resg)\.?\s*aut/.test(n))return 'investment';
  if(/(resgate|aplicacao)\s*(rdb|cdb|lci|lca|poupanca|fundo)|rdb/.test(n))return 'investment';
  if(/gastos\s*cartao\s*de\s*credito|pagto\.?\s*por\s*deb|pgto\s*cartao/.test(n))return 'card_bill';
  if(/doacao|dizimo|oferta/.test(n))return 'donation';
  return null}
function dupOf(r){const t=r.suggested_type||'expense';return history.find(h=>h.source!=='bank_import'&&h.type===t&&Number(h.amount)===Number(r.amount)&&Math.abs(new Date(h.occurred_on)-new Date(r.transaction_date))<=2*864e5)}
function renderBank(){
  const list=$('connectionsList');if(!list)return;
  list.innerHTML=connections.length?connections.map(c=>`<div class="tx-row"><div><strong>${esc(c.institution||'Banco conectado')}</strong><small>${c.last_synced_at?'Última sincronização: '+esc(new Date(c.last_synced_at).toLocaleString('pt-BR')):'Ainda não sincronizado'}</small></div></div>`).join(''):'<p class="muted">Nenhum banco conectado ainda.</p>';
  $('syncBank').disabled=!connections.length;
  const rf=$('reviewFilter')?$('reviewFilter').value:'all';
  const info=r=>{const type=r.suggested_type||'expense',sug=suggestFor(r),dup=dupOf(r);const ak=r.suggested_movement?null:autoKind(r);const kind=r.suggested_movement||ak||(sug&&sug.kind)||'normal';const catOk=sug&&sug.cat&&categories.some(c=>c.id===sug.cat&&c.kind===(type==='income'?'income':'expense'))?sug.cat:null;return {type,sug,dup,kind,catOk,ak,has:!!(catOk||kind!=='normal')}};
  const shown=reviews.map(r=>({r,i:info(r)})).filter(({i})=>rf==='all'||((rf==='expense'||rf==='income')?i.type===rf:rf==='suggested'?i.has:rf==='nosuggest'?!i.has:rf==='dup'?!!i.dup:i.kind===rf));
  $('reviewList').innerHTML=shown.length?shown.map(({r,i})=>{const {type,sug,dup,kind,catOk,ak}=i;
    return `<div class="tx-row" data-review="${r.id}" style="flex-wrap:wrap;gap:8px${dup?';border-left:3px solid #c5a45b;padding-left:8px':''}"><div><strong>${esc(r.description)}</strong><small>${formatDate(r.transaction_date)} · ${esc(accountName(r.account_id))}${r.payment_method?' · '+esc(PM[r.payment_method]||r.payment_method):''}${r.counterparty?' · '+esc(r.counterparty):''}</small></div><strong class="${type==='income'?'positive':'negative'}">${money(r.amount)}</strong>
      ${dup?`<div class="notice" style="width:100%;margin:0">⚠ Possível duplicado: já existe “${esc(dup.description)}” de ${money(dup.amount)} em ${formatDate(dup.occurred_on)}, lançado por você. Se for a mesma despesa, toque em <strong>Ignorar</strong>.</div>`:''}
      ${r.bank_status==='pending'?`<small class="muted" style="width:100%">Compra no cartão ainda não confirmada pelo banco (fatura aberta). Quando o banco confirmar, ela é atualizada sem duplicar.</small>`:''}
      ${ak?`<small class="muted" style="width:100%">Reconhecido pelo texto da descrição: ${esc(KIND[ak])}.</small>`:''}${sug&&!ak&&(catOk||kind!=='normal')&&!r.suggested_movement?`<small class="muted" style="width:100%">Sugerido pelo histórico (${sug.count} lançamento${sug.count>1?'s':''} parecido${sug.count>1?'s':''}).</small>`:''}
      <div class="button-row" style="width:100%"><select class="rv-type"><option value="expense"${type==='expense'?' selected':''}>Despesa</option><option value="income"${type==='income'?' selected':''}>Receita</option></select><select class="rv-kind">${Object.entries(KIND).map(([k,v])=>`<option value="${k}"${kind===k?' selected':''}>${v}</option>`).join('')}</select><select class="rv-cat"${kind!=='normal'?' style="display:none"':''}>${catOptions(type,catOk)}</select><button class="primary compact" type="button" data-act="approve">Aprovar</button><button class="secondary compact" type="button" data-act="reject">Ignorar</button></div></div>`}).join(''):`<div class="empty-state">${reviews.length?'Nenhum lançamento neste filtro.':'Nenhum lançamento aguardando revisão.'}</div>`;
  const inv=reviews.filter(r=>(r.suggested_movement||autoKind(r))==='investment');const bb=$('approveInvest');
  if(bb){bb.classList.toggle('hidden',!inv.length);bb.textContent=`Aprovar aplicações e resgates (${inv.length})`}
}
async function approveReview(row){
  const r=reviews.find(x=>x.id===row.dataset.review);if(!r)return;
  const type=row.querySelector('.rv-type').value,kind=row.querySelector('.rv-kind').value,catId=kind==='normal'?row.querySelector('.rv-cat').value:'',category=categories.find(c=>c.id===catId);
  if(isCardAcc(r.account_id)&&!r.suggested_type&&type==='expense'&&kind==='normal'&&!confirm('Este item chegou do banco como CRÉDITO no cartão (pode ser estorno ou reembolso). Registrar como despesa mesmo assim?'))throw new Error('Cancelado: nada foi registrado.');
  const {error}=await client.from('transactions').insert({family_id:family,type,amount:Number(r.amount),description:r.description,category_id:catId||null,occurred_on:r.transaction_date,member_user_id:session.user.id,account_id:r.account_id,cost_behavior:category?.cost_behavior||(type==='income'?'income':'variable'),source:'bank_import',movement_kind:kind,payment_method:r.payment_method||null,counterparty:r.counterparty||null,external_transaction_id:r.external_transaction_id,installment_number:r.installment_number??null,installment_total:r.installment_total??null,created_by:session.user.id});
  if(error)throw error;
  const {error:e2}=await client.from('bank_import_review').update({review_status:'approved',final_type:type,final_movement:kind,final_category_id:catId||null,reviewed_by:session.user.id,reviewed_at:new Date().toISOString()}).eq('id',r.id);
  if(e2)throw e2;
  await loadAll();toast('Lançamento aprovado.');
}
async function rejectReview(row){
  const {error}=await client.from('bank_import_review').update({review_status:'rejected',reviewed_by:session.user.id,reviewed_at:new Date().toISOString()}).eq('id',row.dataset.review);
  if(error)throw error;
  await loadAll();toast('Lançamento ignorado.');
}
$('reviewList').addEventListener('click',async e=>{const b=e.target.closest('button[data-act]');if(!b)return;const row=b.closest('[data-review]');b.disabled=true;try{await(b.dataset.act==='approve'?approveReview(row):rejectReview(row))}catch(err){toast(err.message);b.disabled=false}});
$('reviewList').addEventListener('change',e=>{const row=e.target.closest('[data-review]');if(e.target.classList.contains('rv-type'))row.querySelector('.rv-cat').innerHTML=catOptions(e.target.value,null);if(e.target.classList.contains('rv-kind'))row.querySelector('.rv-cat').style.display=e.target.value==='normal'?'':'none'});
$('connectManual').onclick=()=>{$('itemId').value='';$('itemName').value='';message('connectMessage','');openDialog('connectDialog')};
$('connectForm').onsubmit=async e=>{e.preventDefault();try{const item=$('itemId').value.trim();if(!/^[0-9a-f-]{36}$/i.test(item))throw new Error('Item ID inválido. Copie o código novamente no app de demonstração da Pluggy.');const {error}=await client.from('bank_connections').insert({family_id:family,provider:'pluggy',item_id:item,institution:$('itemName').value.trim()||null,created_by:session.user.id});if(error)throw error;closeDialog('connectDialog');await loadAll();toast('Banco conectado. Toque em Sincronizar agora.')}catch(err){message('connectMessage',err.message)}};
$('syncBank').onclick=async()=>{const btn=$('syncBank');btn.disabled=true;btn.textContent='Sincronizando…';$('syncResult').textContent='';try{const {data,error}=await client.functions.invoke('pluggy-sync');if(error){let msg=error.message;try{const j=await error.context.json();msg=j.error||msg}catch(_){}throw new Error(msg)}await loadAll();
  const when=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  $('syncResult').textContent=[`Última sincronização às ${when}: ${data.new_transactions} novos lançamentos para revisar; a Pluggy devolveu ${data.fetched_transactions} lançamentos em ${data.checked_accounts} contas.`,...(data.errors||[]).map(x=>'⚠ '+x),...(data.details||[]).map(x=>'• '+x)].join('\n');
  toast(`Sincronizado: ${data.new_transactions} novos lançamentos para revisar.`+(data.errors?.length?' Há avisos abaixo.':''))}catch(err){$('syncResult').textContent='⚠ '+err.message;toast(err.message)}finally{btn.textContent='Sincronizar agora';btn.disabled=!connections.length}};
if(configured&&window.supabase){client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);client.auth.getSession().then(({data})=>{if(data.session){session=data.session;boot()}else showAuth()});client.auth.onAuthStateChange((_event,s)=>{if(s){session=s;boot()}else showAuth()})}else showAuth();
const APP_VERSION='108';
if('serviceWorker'in navigator){const hadController=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController&&!reloaded){reloaded=true;location.reload()}});
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{}))}
async function hardRefresh(){try{const rs=await navigator.serviceWorker?.getRegistrations?.();for(const r of rs||[])await r.unregister()}catch(e){}try{for(const k of await caches.keys())await caches.delete(k)}catch(e){}try{await Promise.all(['./','index.html','app.js','styles.css','sw.js','manifest.webmanifest'].map(f=>fetch(f,{cache:'reload'})))}catch(e){}const u=new URL(location.href);u.searchParams.set('v',Date.now());location.replace(u.toString())}
// Ao abrir (Chrome ou app), compara a versão carregada com a publicada; se diferir, limpa o cache e recarrega sozinho (uma vez).
(async()=>{try{const t=await (await fetch('sw.js?c='+Date.now(),{cache:'no-store'})).text(),m=t.match(/familia-equilibrio-v(\d+)/);
  if(m&&m[1]!==APP_VERSION&&!sessionStorage.getItem('hr'+m[1])){sessionStorage.setItem('hr'+m[1],'1');hardRefresh()}}catch(e){}})();
window.addEventListener('DOMContentLoaded',()=>{const b=document.getElementById('clearCache');if(b)b.onclick=hardRefresh;const v=document.getElementById('appVersion');if(v)v.textContent='Versão do app: '+APP_VERSION});

// Conexão online: abre o widget oficial da Pluggy (escolher banco, entrar e autorizar no próprio widget).
$('connectBank').onclick=async()=>{const btn=$('connectBank');btn.disabled=true;try{
  if(typeof PluggyConnect==='undefined')throw new Error('O widget da Pluggy não carregou. Verifique a internet e tente de novo.');
  const {data,error}=await client.functions.invoke('pluggy-connect-token');
  if(error){let msg=error.message;try{const j=await error.context.json();msg=j.error||msg}catch(_){}throw new Error(msg)}
  const widget=new PluggyConnect({connectToken:data.connectToken,includeSandbox:false,
    onSuccess:async({item})=>{try{
      const {error:ie}=await client.from('bank_connections').insert({family_id:family,provider:'pluggy',item_id:item.id,institution:item.connector?.name||null,created_by:session.user.id});
      if(ie&&ie.code!=='23505')throw ie;
      await loadAll();toast('Banco conectado. Toque em Sincronizar agora.')}catch(err){toast(err.message)}},
    onError:err=>toast(err?.message||'Não foi possível conectar o banco.')});
  await widget.init()}catch(err){toast(err.message)}finally{btn.disabled=false}};
// Instalação como app (Android/Chrome): mostra o botão quando o navegador permitir.
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;$('installApp').classList.remove('hidden')});
$('installApp').onclick=async()=>{if(!installEvt)return;installEvt.prompt();await installEvt.userChoice;installEvt=null;$('installApp').classList.add('hidden')};
window.addEventListener('appinstalled',()=>$('installApp').classList.add('hidden'));

// Nomes de pessoas da família para reconhecer transferências (ex.: Graziela).
function renderAliases(){const el=$('aliasList');if(!el)return;el.innerHTML=aliases.length?aliases.map(x=>`<div class="tx-row"><div><strong>${esc(x.name)}</strong></div><button class="text-button" type="button" data-alias-del="${x.id}">Remover</button></div>`).join(''):'<p class="muted tiny">Nenhum nome extra cadastrado.</p>'}
$('aliasForm').onsubmit=async e=>{e.preventDefault();try{const name=$('aliasName').value.trim();const {error}=await client.from('family_aliases').insert({family_id:family,name,created_by:session.user.id});if(error)throw error;$('aliasName').value='';await loadAll();toast('Nome adicionado.')}catch(err){toast(err.message)}};
$('aliasList').addEventListener('click',async e=>{const b=e.target.closest('[data-alias-del]');if(!b)return;const {error}=await client.from('family_aliases').delete().eq('id',b.dataset.aliasDel);if(error)return toast(error.message);await loadAll()});

// Criar categoria na hora da classificação (opção "＋ Nova categoria…" no seletor de categoria).
let catTarget=null,catSaved=false;
document.addEventListener('change',e=>{const s=e.target;if(!s.matches||!s.matches('.rv-cat,#txCategory,.rc-cat,#bulkRecat,#rcCat')||s.value!=='__new__')return;
  catTarget=s;catSaved=false;const type=s.id==='txCategory'?$('txType').value:s.dataset.type||(s.id==='bulkRecat'||s.id==='rcCat'?'expense':s.closest('[data-review]').querySelector('.rv-type').value);
  $('catKind').value=type==='income'?'income':'expense';$('catName').value='';$('catBehavior').value='variable';$('catBehaviorWrap').style.display=type==='income'?'none':'';message('catMessage','');openDialog('catDialog')});
$('catKind').onchange=()=>{$('catBehaviorWrap').style.display=$('catKind').value==='income'?'none':''};
$('catDialog').addEventListener('close',()=>{if(!catSaved&&catTarget)catTarget.selectedIndex=0});
$('catForm').onsubmit=async e=>{e.preventDefault();try{
  const name=$('catName').value.trim();if(name.length<2)throw new Error('Digite o nome da categoria.');
  const kind=$('catKind').value;
  if(categories.some(c=>c.kind===kind&&c.name.toLowerCase()===name.toLowerCase()))throw new Error('Já existe uma categoria com esse nome.');
  const {data,error}=await client.from('categories').insert({family_id:family,name,kind,cost_behavior:kind==='income'?'income':$('catBehavior').value}).select().single();
  if(error)throw new Error(error.code==='42501'?'Só o administrador da família pode criar categorias.':error.message);
  categories.push(data);catSaved=true;
  // atualiza todos os seletores abertos sem perder o que já foi escolhido nos outros itens
  document.querySelectorAll('.rv-cat').forEach(sel=>{const cur=sel===catTarget?data.id:sel.value;const t=sel.closest('[data-review]').querySelector('.rv-type').value;sel.innerHTML=catOptions(t);if([...sel.options].some(o=>o.value===cur))sel.value=cur});
  const tx=$('txCategory'),curTx=tx===catTarget?data.id:tx.value;tx.innerHTML=catOptions($('txType').value);if([...tx.options].some(o=>o.value===curTx))tx.value=curTx;
  $('budgetCategory').innerHTML=categories.filter(c=>c.kind==='expense').map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
  document.querySelectorAll('.rc-cat').forEach(sel=>{if(sel===catTarget)return;const cur=sel.value;sel.innerHTML='<option value="">— sem categoria —</option>'+catOptions(sel.dataset.type);if([...sel.options].some(o=>o.value===cur))sel.value=cur});
  if(catTarget&&catTarget.classList.contains('rc-cat')){catTarget.innerHTML='<option value="">— sem categoria —</option>'+catOptions(catTarget.dataset.type,data.id);catTarget.value=data.id;saveRecat(catTarget)}
  if(catTarget&&catTarget.id==='rcCat'){catTarget.innerHTML=catOptions('expense',data.id);catTarget.value=data.id}
  if(recatMode&&catTarget&&catTarget.id!=='bulkRecat')renderRecatBar();
  if(catTarget&&catTarget.id==='bulkRecat'){renderRecatBar();$('bulkRecat').value=data.id}
  closeDialog('catDialog');toast('Categoria criada: '+name)}catch(err){message('catMessage',err.message)}};

// Varredura: reaplica o aprendizado do histórico em todos os itens pendentes e resume o resultado.
$('reviewFilter').onchange=renderBank;
$('scanReview').onclick=()=>{learnMap=null;renderBank();
  let has=0,dups=0;for(const r of reviews){const type=r.suggested_type||'expense',sug=suggestFor(r);const ok=r.suggested_movement||autoKind(r)||(sug&&((sug.cat&&categories.some(c=>c.id===sug.cat&&c.kind===(type==='income'?'income':'expense')))||sug.kind!=='normal'));if(ok)has++;if(dupOf(r))dups++}
  $('scanResult').textContent=reviews.length?`Varredura concluída: ${has} de ${reviews.length} itens já vieram classificados pelo histórico (${reviews.length-has} precisam da sua classificação) e ${dups} possível(is) duplicado(s). Revise e toque em Aprovar.`:'Nenhum item aguardando revisão.';}

// Aba Investimentos: carteira importada das contas conectadas + visão de contas e cartões.
const INV_TYPE={FIXED_INCOME:'Renda fixa',MUTUAL_FUND:'Fundos de investimento',EQUITY:'Ações',ETF:'ETFs',SECURITY:'Previdência e outros títulos',CO:'COE',COE:'COE',OTHER:'Outros'};
// Rentabilidade: o banco não informa o lucro, então usa o rendimento calculado pela variação diária das cotas (sem contar aportes e resgates).
function rentMetric(metric,profit,invested){let r=[];try{r=yieldCalc().filter(x=>x.last)}catch(_){}
  const pc=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%',sg=v=>(v>=0?'+ ':'− ')+money(Math.abs(v));
  const mo=r.map(x=>x.month).filter(Boolean),all=r.map(x=>x.all).filter(Boolean);
  if(mo.length){const g=mo.reduce((s,x)=>s+x.gain,0),b=mo.reduce((s,x)=>s+(x.pct?x.gain/(x.pct/100):0),0),ga=all.reduce((s,x)=>s+x.gain,0);
    return metric('Rentabilidade no mês',sg(g),`${b?pc(g/b*100)+' no mês · ':''}desde o início do registro ${sg(ga)}`)}
  if(investments.some(i=>i.profit!=null))return metric('Rentabilidade',money(profit),invested?`sobre ${money(invested)} aplicados`:'');
  return metric('Rentabilidade','—','Aparece depois que o banco atualizar as cotas (os fundos do BB atualizam em dia útil)')}
function renderInvestments(){const box=$('investmentsContent');if(!box)return;
  const sum=(arr,f)=>arr.reduce((s,x)=>s+(Number(f(x))||0),0);
  const total=sum(investments,i=>i.balance),invested=sum(investments.filter(i=>i.amount_invested!=null),i=>i.amount_invested),profit=sum(investments.filter(i=>i.profit!=null),i=>i.profit);
  const bank=sum(accounts.filter(a=>a.account_type==='bank_account'&&a.balance!=null),a=>a.balance),cards=cardOpen().total;
  const last=investments.map(i=>i.updated_at).sort().pop();
  const metric=(t,v,s)=>`<article class="metric"><span>${t}</span><strong>${v}</strong><small>${s}</small></article>`;
  let html=`<div class="metric-grid">${metric('Investimentos',money(total),investments.length+' aplicações')}${metric('Saldo em contas',money(bank),'Contas bancárias conectadas')}${metric('Cartões em aberto',money(cards),'Valor usado nos cartões')}${rentMetric(metric,profit,invested)}</div>`;
  html+=openCardsHtml();
  if(!investments.length){html+='<div class="panel empty-state">Nenhum investimento encontrado. Toque em <strong>Sincronizar agora</strong> em Contas e cartões. Se continuar vazio, o banco pode não estar compartilhando investimentos no Open Finance: confira as permissões da conexão no MeuPluggy.</div>';box.innerHTML=html;return}
  const groups={};investments.forEach(i=>{const k=i.type||'OTHER';(groups[k]=groups[k]||[]).push(i)});
  html+=Object.entries(groups).sort((x,y)=>sum(y[1],i=>i.balance)-sum(x[1],i=>i.balance)).map(([k,list])=>{const sub=sum(list,i=>i.balance);
    return `<article class="panel"><div class="panel-heading"><div><h3>${esc(INV_TYPE[k]||k)}</h3><p class="muted">${money(sub)}${total?` · ${Math.round(sub/total*100)}% da carteira`:''}</p></div></div>${list.map(i=>`<div class="tx-row"><div><strong>${esc(i.name)}</strong><small>${esc([i.institution,i.issuer&&i.issuer!==i.institution?i.issuer:null,i.annual_rate!=null?Number(i.annual_rate).toLocaleString('pt-BR',{maximumFractionDigits:2})+'% a.a.':null,i.due_date?'vence '+formatDate(i.due_date):null].filter(Boolean).join(' · '))}</small></div><strong>${money(i.balance)}</strong></div>`).join('')}</article>`}).join('');
  html+=yieldHtml();
  html+=`<p class="tiny muted">Atualizado em ${last?new Date(last).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'—'}. Os valores vêm do banco via Open Finance; não entram nas receitas e despesas.</p>`;
  box.innerHTML=html}

// Aprova de uma vez as aplicações/resgates de investimento (ex.: Rende Fácil), sem contar como receita ou despesa.
$('approveInvest').onclick=async()=>{const inv=reviews.filter(r=>(r.suggested_movement||autoKind(r))==='investment');if(!inv.length)return;
  const total=inv.reduce((s,r)=>s+Number(r.amount),0);
  if(!confirm(`Aprovar ${inv.length} lançamento(s) (soma de ${money(total)}) como aplicação/resgate de investimento? Eles não contam como receita nem despesa.`))return;
  const b=$('approveInvest');b.disabled=true;try{
    const rows=inv.map(r=>({family_id:family,type:r.suggested_type||'expense',amount:Number(r.amount),description:r.description,category_id:null,occurred_on:r.transaction_date,member_user_id:session.user.id,account_id:r.account_id,cost_behavior:(r.suggested_type==='income')?'income':'variable',source:'bank_import',movement_kind:'investment',payment_method:r.payment_method||null,counterparty:r.counterparty||null,external_transaction_id:r.external_transaction_id,installment_number:r.installment_number??null,installment_total:r.installment_total??null,created_by:session.user.id}));
    const {error}=await client.from('transactions').insert(rows);if(error)throw error;
    const {error:e2}=await client.from('bank_import_review').update({review_status:'approved',final_movement:'investment',reviewed_by:session.user.id,reviewed_at:new Date().toISOString()}).in('id',inv.map(r=>r.id));if(e2)throw e2;
    await loadAll();toast(`${inv.length} lançamento(s) aprovados como investimento.`)}catch(err){toast(err.message)}finally{b.disabled=false}};

// Resumo patrimonial da tela inicial: contas, investimentos e cartões.
// Cartões com o mesmo limite e o mesmo valor em aberto (limite compartilhado) entram uma única vez na soma.
function cardOpen(){const seen=new Set(),list=[];let total=0;
  for(const a of accounts.filter(x=>x.account_type==='credit_card'&&x.balance!=null)){const key=a.credit_limit&&Number(a.balance)>0?a.credit_limit+'|'+a.balance:a.id;const shared=seen.has(key);seen.add(key);list.push({a,shared});if(!shared)total+=Number(a.balance)}
  return {total,list}}
function renderWealth(){const el=$('wealthPanel');if(!el)return;
  const bankList=accounts.filter(a=>a.account_type==='bank_account'&&a.balance!=null),bank=bankList.reduce((s,a)=>s+Number(a.balance),0);
  const inv=investments.reduce((s,i)=>s+(Number(i.balance)||0),0),cards=cardOpen(),net=bank+inv-cards.total;
  if(!bankList.length&&!investments.length&&!cards.list.length){el.innerHTML='';return}
  const card=(t,v,s,cls='')=>`<article class="metric ${cls}"><span>${t}</span><strong>${money(v)}</strong><small>${s}</small></article>`;
  const invByType={};investments.forEach(i=>{const k=INV_TYPE[i.type||'OTHER']||i.type||'Outros';invByType[k]=(invByType[k]||0)+(Number(i.balance)||0)});
  const row=(n,v,x='')=>`<div class="tx-row"><div><strong>${esc(n)}</strong>${x?`<small>${esc(x)}</small>`:''}</div><strong>${money(v)}</strong></div>`;
  el.innerHTML=`<div class="metric-grid">${card('Saldo em contas',bank,bankList.length+' conta(s) bancária(s)')}${card('Investimentos',inv,investments.length+' aplicação(ões)')}${card('Cartões em aberto',cards.total,cards.list.length+' cartão(ões)')}${card('Total (contas + investimentos − cartões)',net,'Posição atual',net>=0?'highlight':'')}</div>
  <details class="panel" style="margin-bottom:16px"><summary style="cursor:pointer;font-weight:600">Ver detalhes dos saldos</summary>
   <h4>Contas</h4>${bankList.map(a=>row(a.name,a.balance,a.owner_name||'')).join('')||'<p class="muted tiny">Sem contas com saldo.</p>'}
   <h4>Investimentos</h4>${Object.entries(invByType).sort((x,y)=>y[1]-x[1]).map(([n,v])=>row(n,v)).join('')||'<p class="muted tiny">Nenhum investimento importado.</p>'}
   <h4>Cartões em aberto</h4>${cards.list.map(({a,shared})=>row(a.name,a.balance,shared?'mesmo limite e valor de outro cartão: contado uma vez':(a.credit_limit?'limite '+money(a.credit_limit):''))).join('')||'<p class="muted tiny">Sem cartões com saldo.</p>'}
   <p class="tiny muted">Valores informados pelos bancos${(()=>{const d=[...accounts.map(a=>a.balance_updated_at),...investments.map(i=>i.updated_at)].filter(Boolean).sort().pop();return d?' em '+new Date(d).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):''})()}. Se um investimento (como o Rende Fácil) já estiver somado no saldo da conta, o total pode ficar maior que o real.</p></details>`}

// Aba Meses: histórico de qualquer mês e comparativo mês a mês (receitas, despesas e economia).
// Conta como receita/despesa o mesmo que o painel: movimentos normais e doações (transferências, faturas e aplicações ficam de fora).
let monthsSel=null;
const MONTH_FULL=k=>new Date(k+'-15T12:00:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
const MONTH_SHORT=k=>new Date(k+'-15T12:00:00').toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}).replace('.','');
const shiftMonth=(k,n)=>{const d=new Date(k+'-15T12:00:00');d.setMonth(d.getMonth()+n);return d.toISOString().slice(0,7)};
function catLabel(t){return t.category_id?(categories.find(c=>c.id===t.category_id)?.name||'Sem categoria'):(t.movement_kind==='donation'?'Doações e ofertas':'Sem categoria')}
function monthAgg(dayLimit){const m={};for(const t of history){if(!['normal','donation'].includes(t.movement_kind||'normal'))continue;if(dayLimit&&Number(String(t.occurred_on).slice(8,10))>dayLimit)continue;const k=String(t.occurred_on).slice(0,7),o=m[k]||(m[k]={income:0,expense:0,extra:0,cats:{},list:[]}),v=Number(t.amount)||0;
    if(t.type==='income')o.income+=v;else{o.expense+=v;if(t.is_extraordinary)o.extra+=v;const c=catLabel(t);o.cats[c]=(o.cats[c]||0)+v;o.list.push(t)}}
  return m}
function renderMonths(){const box=$('monthsContent');if(!box)return;
  const cur=month();if(!monthsSel)monthsSel=cur;const agg=monthAgg(),sel=monthsSel,prev=shiftMonth(sel,-1),part=sel===cur,aggP=part?monthAgg(Number(today().slice(8,10))):agg,sameTxt=part?' (até dia '+Number(today().slice(8,10))+')':'';
  const g=k=>agg[k]||{income:0,expense:0,cats:{},list:[]},S=g(sel),P=aggP[prev]||{income:0,expense:0,cats:{},list:[]};
  const save=S.income-S.expense,rate=S.income>0?save/S.income*100:null,pctTxt=v=>v==null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:0})+'%';
  const diff=(now,before)=>{const d=now-before;if(!before&&!now)return '—';const p=before?` (${d>=0?'+':''}${(d/before*100).toLocaleString('pt-BR',{maximumFractionDigits:0})}%)`:'';return `${d>=0?'+':'−'} ${money(Math.abs(d))}${p}`};
  const metric=(t,v,s,cls)=>`<article class="metric ${cls||''}"><span>${t}</span><strong>${v}</strong><small>${s}</small></article>`;
  // últimos 12 meses terminando no mês escolhido
  const seq=[];for(let i=11;i>=0;i--)seq.push(shiftMonth(sel,-i));
  const maxV=Math.max(1,...seq.map(k=>Math.max(g(k).income,g(k).expense)));
  const rows=seq.slice().reverse().map(k=>{const x=g(k),sv=x.income-x.expense,r=x.income>0?sv/x.income*100:null,has=x.income||x.expense;
    return `<tr data-m="${k}" style="cursor:pointer${k===sel?';background:#1d5a4315':''}"><td>${esc(MONTH_SHORT(k))}</td><td>${has?money(x.income):'—'}</td><td>${has?money(x.expense):'—'}</td><td>${has?money(x.expense-(x.extra||0)):'—'}</td><td class="${sv>=0?'positive':'negative'}">${has?money(sv):'—'}</td><td>${has?pctTxt(r):'—'}</td></tr>`}).join('');
  const bars=seq.map(k=>{const x=g(k);return `<div style="flex:1;min-width:0;text-align:center" data-m="${k}"><div style="height:90px;display:flex;align-items:flex-end;justify-content:center;gap:2px"><div title="Receitas" style="width:40%;background:#1d5a43;height:${Math.max(x.income?3:0,x.income/maxV*100)}%"></div><div title="Despesas" style="width:40%;background:#b64d43;height:${Math.max(x.expense?3:0,x.expense/maxV*100)}%"></div></div><small style="font-size:9px;${k===sel?'font-weight:700':''}">${esc(MONTH_SHORT(k).split(' ')[0])}</small></div>`}).join('');
  const cats=[...new Set([...Object.keys(S.cats),...Object.keys(P.cats)])].sort((x,y)=>(S.cats[y]||0)-(S.cats[x]||0));
  const catRows=cats.map(c=>{const n=S.cats[c]||0,p=P.cats[c]||0,d=n-p;return `<tr><td>${esc(c)}</td><td>${n?money(n):'—'}</td><td>${p?money(p):'—'}</td><td class="${d>0?'negative':d<0?'positive':''}">${d?(d>0?'+ ':'− ')+money(Math.abs(d)):'—'}</td></tr>`}).join('');
  const top=S.list.slice().sort((x,y)=>String(y.occurred_on).localeCompare(String(x.occurred_on))||Number(y.amount)-Number(x.amount)).map(t=>`<div class="tx-row"><div><strong>${esc(t.description)}</strong><small>${esc(catLabel(t))} · ${formatDate(t.occurred_on)}${parcelTag(t.description)}${t.is_extraordinary?' · <b>extraordinário</b>':''}</small></div><strong class="negative">− ${money(t.amount)}</strong></div>`).join('');
  box.innerHTML=`<div class="button-row" style="margin-bottom:12px;align-items:center"><button class="secondary compact" type="button" data-m="${prev}">◀</button><input type="month" id="monthsPick" value="${sel}" max="${cur}" style="flex:1;min-width:0"><button class="secondary compact" type="button" data-m="${shiftMonth(sel,1)}"${sel>=cur?' disabled':''}>▶</button></div>
  <h3 style="text-transform:capitalize;margin:4px 0 12px">${esc(MONTH_FULL(sel))}</h3>
  <div class="metric-grid">${metric('Receitas',money(S.income),'Comparado a '+MONTH_SHORT(prev)+sameTxt+': '+diff(S.income,P.income))}${metric('Despesas',money(S.expense),'Comparado a '+MONTH_SHORT(prev)+sameTxt+': '+diff(S.expense,P.expense))}${metric('Despesas recorrentes',money(S.expense-(S.extra||0)),(S.extra?'Sem os extraordinários ('+money(S.extra)+')':'Nenhum gasto extraordinário marcado'))}${metric('Economia do mês',money(save),'Receitas menos despesas',save>=0?'highlight':'')}${metric('Taxa de economia',pctTxt(rate),'Meta: 20%'+(rate==null?'':rate>=20?' · meta atingida':' · abaixo da meta'))}</div>
  <article class="panel"><div class="panel-heading"><div><h3>Mês a mês</h3><p class="muted">Receitas (verde) e despesas (vermelho) dos últimos 12 meses. Toque num mês para abrir.</p></div></div><div style="display:flex;gap:2px;align-items:flex-end;margin-bottom:12px">${bars}</div>
   <div class="table-wrap"><table class="data-table"><thead><tr><th>Mês</th><th>Receitas</th><th>Despesas</th><th>Recorrente</th><th>Economia</th><th>Taxa</th></tr></thead><tbody>${rows}</tbody></table></div></article>
  <article class="panel"><div class="panel-heading"><div><h3>Categorias: ${esc(MONTH_SHORT(sel))} × ${esc(MONTH_SHORT(prev))}${sameTxt}</h3><p class="muted">Vermelho: gastou mais que no mês anterior. Verde: gastou menos.</p></div></div>${cats.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Categoria</th><th>${esc(MONTH_SHORT(sel))}</th><th>${esc(MONTH_SHORT(prev))}</th><th>Diferença</th></tr></thead><tbody>${catRows}</tbody></table></div>`:'<div class="empty-state">Sem despesas nesses meses.</div>'}</article>
  ${matrixHtml(agg,aggP,sel,prev,part)}
  <article class="panel"><div class="panel-heading"><div><h3>Todas as despesas do mês (${S.list.length}) · ${money(S.expense)}</h3><p class="muted">É a mesma soma da tela inicial, da mais recente para a mais antiga.</p></div></div>${top||'<div class="empty-state">Nenhuma despesa neste mês.</div>'}</article>
  <p class="tiny muted">Não entram: transferências entre contas da família, pagamentos de fatura e aplicações/resgates. Doações contam como despesa.${history.length>=3000?' ':''}</p>`}
$('monthsContent').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b||b.disabled)return;monthsSel=b.dataset.m;renderMonths();window.scrollTo({top:0})});
$('monthsContent').addEventListener('change',e=>{if(e.target.id==='monthsPick'&&e.target.value){monthsSel=e.target.value;renderMonths()}});

// Conciliação: procura lançamentos possivelmente duplicados e movimentações internas contadas como receita/despesa.
const RECON_KEY='recon_dismissed';let reconOpen=false;
const reconDismissed=()=>{try{return new Set(JSON.parse(localStorage.getItem(RECON_KEY)||'[]'))}catch(e){return new Set()}};
const reconDismiss=k=>{try{const s=reconDismissed();s.add(k);localStorage.setItem(RECON_KEY,JSON.stringify([...s]))}catch(e){}};
const dnorm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\d+/g,'').replace(/[^a-z]+/g,' ').trim().slice(0,22);
function reconFind(){const out=[],dis=reconDismissed(),days=(x,y)=>Math.abs((new Date(x)-new Date(y))/864e5);
  const counted=history.filter(t=>['normal','donation'].includes(t.movement_kind||'normal'));
  for(const t of history){if((t.movement_kind||'normal')!=='normal')continue;const k=autoKind(t);if(k&&!dis.has('k'+t.id))out.push({key:'k'+t.id,kind:'fix',t,to:k})}
  const seen=new Set();
  for(let i=0;i<counted.length;i++)for(let j=i+1;j<counted.length;j++){const x=counted[i],y=counted[j];
    if(x.type!==y.type||Number(x.amount)!==Number(y.amount)||x.account_id!==y.account_id||days(x.occurred_on,y.occurred_on)>1)continue;
    if(dnorm(x.description)!==dnorm(y.description))continue;
    const key='d'+[x.id,y.id].sort().join('-');if(dis.has(key)||seen.has(key))continue;seen.add(key);out.push({key,kind:'dup',a:x,b:y})}
  const bills=history.filter(t=>t.movement_kind==='card_bill'&&t.type==='expense');
  for(const t of counted){if(t.type!=='expense'||Number(t.amount)<30)continue;const b=bills.find(x=>Number(x.amount)===Number(t.amount)&&days(x.occurred_on,t.occurred_on)<=3&&x.id!==t.id);
    const key='b'+t.id;if(b&&!dis.has(key))out.push({key,kind:'bill',t,b})}
  return out}
function renderRecon(){const box=$('reconBox');if(!box)return;if(!reconOpen){box.innerHTML='';return}
  const items=reconFind(),line=t=>`<strong>${esc(t.description)}</strong> · ${formatDate(t.occurred_on)} · ${t.type==='income'?'+':'−'} ${money(t.amount)}`;
  const card=(it)=>{const dis=`<button class="secondary compact" data-rd="${it.key}">Não é problema</button>`;
    if(it.kind==='fix')return `<div class="tx-row"><div>${line(it.t)}<small>Parece ${esc(KIND[it.to]||it.to)}, mas está contando como receita/despesa.</small></div><div class="button-row"><button class="primary compact" data-rf="${it.t.id}" data-to="${it.to}">Corrigir</button>${dis}</div></div>`;
    if(it.kind==='dup')return `<div class="tx-row"><div>${line(it.a)}<small>Parecida com: ${line(it.b)}<br>Pode ser repetida ou ser dois pagamentos reais (ex.: pedágio).</small></div><div class="button-row"><button class="secondary compact" data-rx="${it.b.id}">Excluir a segunda</button>${dis}</div></div>`;
    return `<div class="tx-row"><div>${line(it.t)}<small>Mesmo valor de uma fatura paga em ${formatDate(it.b.occurred_on)} (${esc(it.b.description)}). Pode estar contada duas vezes.</small></div><div class="button-row">${dis}</div></div>`};
  box.innerHTML=`<article class="panel"><div class="panel-heading"><div><h3>Conciliação</h3><p class="muted">${items.length?items.length+' ponto(s) para conferir.':'Nenhuma duplicidade encontrada.'} Analisa os últimos ${history.length} lançamentos.</p></div></div>${items.map(card).join('')}</article>`}
document.addEventListener('click',async e=>{const cl=e.target.closest('[data-copylink]');if(cl){try{await navigator.clipboard.writeText(cl.dataset.copylink);toast('Link copiado. Cole no Chrome.')}catch(_){toast('Copie o endereço: '+cl.dataset.copylink)}return}
const b=e.target.closest('#reconBtn,[data-rd],[data-rf],[data-rx]');if(!b)return;
  if(b.id==='reconBtn'){reconOpen=!reconOpen;renderRecon();return}
  if(b.dataset.rd){reconDismiss(b.dataset.rd);renderRecon();return}
  if(b.dataset.rf){const{error}=await client.from('transactions').update({movement_kind:b.dataset.to}).eq('id',b.dataset.rf);if(error)return toast('Não foi possível corrigir: '+error.message);toast('Corrigido.');await loadAll();renderRecon();return}
  if(b.dataset.rx){if(!confirm('Excluir este lançamento? Isso não pode ser desfeito.'))return;const{error}=await client.from('transactions').delete().eq('id',b.dataset.rx);if(error)return toast('Não foi possível excluir: '+error.message);toast('Excluído.');await loadAll();renderRecon()}});

// Reclassificação: edita a categoria de lançamentos já aprovados, um a um ou em lote (pelo filtro/busca atual).
function listedTx(){const q=($('searchTransactions')?.value||'').toLowerCase(),f=$('typeFilter')?.value||'all',cf=$('categoryFilter')?$('categoryFilter').value:'all';
  const isKind=['transfer','card_bill','donation','investment'].includes(f);
  return transactions.filter(t=>(f==='all'||(isKind?t.movement_kind===f:(t.type===f&&['normal','donation'].includes(t.movement_kind||'normal'))))&&(cf==='all'||(cf==='__none__'?(!t.category_id&&['normal','donation'].includes(t.movement_kind||'normal')):t.category_id===cf))&&(`${t.description} ${t.categories?.name||''}`).toLowerCase().includes(q))}
function renderRecatBar(){const box=$('recatBar');if(!box)return;const btn=$('recatToggle');if(btn)btn.textContent=recatMode?'Concluir reclassificação':'Reclassificar despesas';
  if(!recatMode){box.innerHTML='';return}
  const keep=$('bulkRecat')?.value,n=listedTx().filter(t=>t.type==='expense'&&['normal','donation'].includes(t.movement_kind||'normal')).length;
  box.innerHTML=`<article class="panel"><p class="muted">Troque a categoria de cada lançamento na lista abaixo. Para mudar vários de uma vez, busque pelo nome (ex.: <b>vercel</b>, <b>posto</b>), escolha a categoria e aplique. Use <b>＋ Nova categoria…</b> para criar uma nova.</p><div class="button-row"><select id="bulkRecat" data-type="expense" style="flex:1;min-width:0"><option value="">Escolha a categoria para aplicar…</option>${catOptions('expense')}</select><button class="primary" type="button" id="bulkRecatBtn">Aplicar a ${n} despesa(s) listada(s)</button></div><div class="button-row" style="margin-top:8px"><input id="bulkName" placeholder="Dar um nome às listadas (ex.: Aluguel, Diarista, Psicóloga)" maxlength="120" style="flex:1;min-width:0"><button class="secondary" type="button" id="bulkNameBtn">Renomear ${n}</button></div><div class="button-row" style="margin-top:8px"><button class="secondary" type="button" id="bulkExtraBtn">Marcar listadas como extraordinárias</button><button class="secondary" type="button" id="bulkExtraOff">Desmarcar</button></div><div class="button-row" style="margin-top:8px"><button class="secondary" type="button" id="bulkDelBtn">Excluir todas as listadas</button><span class="tiny muted">Use a busca para listar só o que quer apagar. Excluir não pode ser desfeito e o banco não reimporta o lançamento.</span></div><p class="tiny muted">Dica: busque o nome que vem do banco (ex.: <b>maiquel</b>), digite o nome que você quer e toque em Renomear. O texto original do banco fica guardado nas observações.</p></article>`;
  if(keep&&[...$('bulkRecat').options].some(o=>o.value===keep))$('bulkRecat').value=keep}
async function saveRecat(sel){const{error}=await client.from('transactions').update({category_id:sel.value||null}).eq('id',sel.dataset.tx);if(error)return toast('Não foi possível salvar: '+error.message);
  const t=transactions.find(x=>x.id===sel.dataset.tx);if(t){t.category_id=sel.value||null;t.categories=sel.value?{name:categories.find(c=>c.id===sel.value)?.name,kind:t.type}:null}
  const h=history.find(x=>x.id===sel.dataset.tx);if(h)h.category_id=sel.value||null;toast('Categoria atualizada.');offerSimilar(t,sel.value)}
document.addEventListener('change',e=>{const s=e.target;if(s.matches?.('.rc-cat')&&s.value!=='__new__')saveRecat(s);if(s.matches?.('.rc-name'))renameTx([s.dataset.tx],s.value);if(s.matches?.('.rc-extra'))markExtra([s.dataset.tx],s.checked)});
async function renameTx(ids,name){name=String(name||'').trim();if(name.length<2)return toast('Digite um nome com pelo menos 2 letras.');
  for(const id of ids){const t=transactions.find(x=>x.id===id);if(!t||t.description===name)continue;
    const notes=t.notes&&t.notes.trim()?t.notes:'Descrição original do banco: '+t.description;
    const{error}=await client.from('transactions').update({description:name,notes}).eq('id',id);if(error)return toast('Não foi possível renomear: '+error.message);
    t.description=name;t.notes=notes;const h=history.find(x=>x.id===id);if(h)h.description=name}
  toast(ids.length>1?ids.length+' lançamentos renomeados.':'Nome salvo.')}
document.addEventListener('click',async e=>{const b=e.target.closest('#recatToggle,#bulkRecatBtn,#bulkNameBtn,#bulkDelBtn,[data-del]');if(!b)return;
  if(b.dataset.del||b.id==='bulkDelBtn'){const ids=b.dataset.del?[b.dataset.del]:listedTx().filter(t=>['normal','donation'].includes(t.movement_kind||'normal')).map(t=>t.id);
    if(!ids.length)return toast('Nenhum lançamento na lista.');
    const one=ids.length===1?transactions.find(x=>x.id===ids[0]):null;
    if(!confirm(one?`Excluir "${one.description}" (${money(one.amount)})? Isso não pode ser desfeito.`:`Excluir ${ids.length} lançamentos da lista? Isso não pode ser desfeito.`))return;
    const{error}=await client.from('transactions').delete().in('id',ids);if(error)return toast('Não foi possível excluir: '+error.message);
    toast(ids.length===1?'Lançamento excluído.':ids.length+' lançamentos excluídos.');await loadAll();return}
  if(b.id==='bulkNameBtn'){const ids=listedTx().filter(t=>['normal','donation'].includes(t.movement_kind||'normal')).map(t=>t.id),nm=$('bulkName').value;if(!ids.length)return toast('Nenhum lançamento na lista.');if(String(nm).trim().length<2)return toast('Digite o nome primeiro.');if(!confirm(`Renomear ${ids.length} lançamento(s) para "${nm.trim()}"?`))return;await renameTx(ids,nm);renderTransactions();return}
  if(b.id==='recatToggle'){recatMode=!recatMode;renderTransactions();return}
  const cat=$('bulkRecat').value;if(!cat||cat==='__new__')return toast('Escolha a categoria primeiro.');
  const ids=listedTx().filter(t=>t.type==='expense'&&['normal','donation'].includes(t.movement_kind||'normal')).map(t=>t.id);if(!ids.length)return toast('Nenhuma despesa na lista.');
  if(!confirm(`Mudar ${ids.length} despesa(s) para "${categories.find(c=>c.id===cat)?.name}"?`))return;
  const{error}=await client.from('transactions').update({category_id:cat}).in('id',ids);if(error)return toast('Não foi possível salvar: '+error.message);
  toast(ids.length+' despesa(s) reclassificada(s).');await loadAll()});
for(const id of ['searchTransactions','typeFilter','categoryFilter'])document.addEventListener('DOMContentLoaded',()=>{$(id)?.addEventListener('input',renderRecatBar);$(id)?.addEventListener('change',renderRecatBar)});

// Rendimento: usa o histórico de saldo e cotas. Rendimento = cotas × variação do valor da cota, então aportes e resgates não distorcem.
let snaps=[],snapBusy=false,autoSynced=false;
async function snapshotInvestments(){if(snapBusy||!family||!investments.length)return;snapBusy=true;try{
  const rows=investments.filter(i=>Number(i.quantity)>0&&Number(i.balance)>0&&i.reference_date).map(i=>({family_id:family,external_id:i.external_id,name:i.name,ref_date:i.reference_date,balance:i.balance,quantity:i.quantity,created_by:session.user.id}));
  if(rows.length)await client.from('investment_snapshots').upsert(rows,{onConflict:'family_id,external_id,ref_date',ignoreDuplicates:true});
  const{data}=await client.from('investment_snapshots').select('external_id,name,ref_date,balance,quantity').eq('family_id',family).order('ref_date');
  snaps=data||[];renderInvestments()}catch(e){}finally{snapBusy=false}}
// Atualiza os dados do banco sozinho ao abrir o app, se a última sincronização tiver mais de 6 horas.
async function autoSync(){if(autoSynced||!connections.length)return;autoSynced=true;
  const old=connections.some(c=>!c.last_synced_at||Date.now()-new Date(c.last_synced_at)>6*36e5);if(!old)return;
  try{const{error}=await client.functions.invoke('pluggy-sync');if(!error)await loadAll()}catch(e){}}
function yieldCalc(){const by={};for(const s of snaps)(by[s.external_id]=by[s.external_id]||[]).push(s);
  const mk=month(),d30=new Date(Date.now()-30*864e5).toISOString().slice(0,10),res=[];
  for(const [id,list] of Object.entries(by)){const iv=[];for(let i=1;i<list.length;i++){const p=list[i-1],c=list[i],pp=p.balance/p.quantity,cp=c.balance/c.quantity;
      iv.push({to:c.ref_date,from:p.ref_date,base:p.quantity*pp,gain:p.quantity*(cp-pp),days:Math.max(1,Math.round((new Date(c.ref_date)-new Date(p.ref_date))/864e5))})}
    const inv=investments.find(x=>x.external_id===id);if(!inv||!(Number(inv.balance)>0))continue;
    const agg=f=>{const l=iv.filter(f),g=l.reduce((s,x)=>s+x.gain,0),b=l.reduce((s,x)=>s+x.base,0);return l.length?{gain:g,pct:b?g/(b/l.length)*100:0}:null};
    res.push({name:inv.name,balance:Number(inv.balance),n:list.length,last:iv.length?iv[iv.length-1]:null,month:agg(x=>x.to.slice(0,7)===mk),d30:agg(x=>x.to>=d30),all:agg(()=>true),first:list[0]?.ref_date})}
  return res}
function yieldHtml(){const r=yieldCalc(),pc=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%',cell=x=>x?`<span class="${x.gain>=0?'positive':'negative'}">${x.gain>=0?'+':'−'} ${money(Math.abs(x.gain))}</span><br><small class="muted">${pc(x.pct)}</small>`:'—';
  const have=r.filter(x=>x.last);
  if(!have.length)return `<article class="panel"><div class="panel-heading"><div><h3>Rendimento</h3><p class="muted">Comecei a registrar o histórico dos seus investimentos hoje. Depois da próxima atualização do banco (o app atualiza sozinho ao abrir, ou toque em <strong>Sincronizar agora</strong>), o rendimento diário e mensal aparece aqui.</p></div></div></article>`;
  const tot=k=>{const l=have.map(x=>x[k]).filter(Boolean);if(!l.length)return null;const g=l.reduce((s,x)=>s+x.gain,0),b=l.reduce((s,x)=>s+(x.pct?x.gain/(x.pct/100):0),0);return{gain:g,pct:b?g/b*100:0}};
  const lastT=(()=>{const l=have.map(x=>x.last);const g=l.reduce((s,x)=>s+x.gain,0),b=l.reduce((s,x)=>s+x.base,0);return{gain:g,pct:b?g/b*100:0,to:l.map(x=>x.to).sort().pop(),days:Math.max(...l.map(x=>x.days))}})();
  return `<article class="panel"><div class="panel-heading"><div><h3>Rendimento</h3><p class="muted">Ganho real das aplicações, sem contar o dinheiro que você colocou ou tirou. Registro desde ${formatDate(r.map(x=>x.first).filter(Boolean).sort()[0])}.</p></div></div>
  <div class="metric-grid"><article class="metric"><span>Último período</span><strong class="${lastT.gain>=0?'positive':'negative'}">${lastT.gain>=0?'+':'−'} ${money(Math.abs(lastT.gain))}</strong><small>${pc(lastT.pct)} · até ${formatDate(lastT.to)}${lastT.days>1?' ('+lastT.days+' dias)':''}</small></article>
  <article class="metric"><span>No mês</span><strong>${tot('month')?(tot('month').gain>=0?'+':'−')+' '+money(Math.abs(tot('month').gain)):'—'}</strong><small>${tot('month')?pc(tot('month').pct):'Sem dados no mês'}</small></article>
  <article class="metric"><span>Últimos 30 dias</span><strong>${tot('d30')?(tot('d30').gain>=0?'+':'−')+' '+money(Math.abs(tot('d30').gain)):'—'}</strong><small>${tot('d30')?pc(tot('d30').pct):'—'}</small></article></div>
  <div class="table-wrap"><table class="data-table"><thead><tr><th>Aplicação</th><th>Saldo</th><th>Último</th><th>No mês</th></tr></thead><tbody>${have.map(x=>`<tr><td>${esc(x.name.slice(0,48))}</td><td>${money(x.balance)}</td><td>${cell(x.last&&{gain:x.last.gain,pct:x.last.base?x.last.gain/x.last.base*100:0})}</td><td>${cell(x.month)}</td></tr>`).join('')}</tbody></table></div>
  <p class="tiny muted">O banco informa o saldo uma vez por dia, então o rendimento diário vem da diferença entre um dia e o seguinte. Fundos de renda fixa podem variar um pouco de um dia para o outro.</p></article>`}

// Categoria por categoria nos últimos 6 meses: mostra onde a despesa está caindo (verde) ou subindo (vermelho).
function matrixHtml(agg,aggP,sel,prev,part){const ms=[];for(let i=5;i>=0;i--)ms.push(shiftMonth(sel,-i));
  const gc=(k,c)=>(agg[k]?.cats||{})[c]||0,prevC=c=>(aggP[prev]?.cats||{})[c]||0;
  const names=[...new Set(ms.flatMap(k=>Object.keys(agg[k]?.cats||{})))].sort((x,y)=>gc(sel,y)-gc(sel,x)||ms.reduce((s,k)=>s+gc(k,y)-gc(k,x),0));
  if(!names.length)return '';
  let down=0,up=0,saved=0;
  const rows=names.map(c=>{const n=gc(sel,c),p=prevC(c),d=n-p;if(d<-0.005){down++;saved+=-d}else if(d>0.005)up++;
    return `<tr><td>${esc(c)}</td>${ms.map(k=>`<td${k===sel?' style="font-weight:700"':''}>${gc(k,c)?money(gc(k,c)):'—'}</td>`).join('')}<td class="${d<-0.005?'positive':d>0.005?'negative':''}">${d<-0.005?'▼ ':d>0.005?'▲ ':''}${Math.abs(d)>0.005?money(Math.abs(d)):'—'}</td></tr>`}).join('');
  return `<article class="panel"><div class="panel-heading"><div><h3>Categoria por categoria</h3><p class="muted">${down} categoria(s) com gasto menor que no mês anterior${part?' (até o mesmo dia)':''}, ${up} com gasto maior. Redução somada: ${money(saved)}.</p></div></div>
  <div class="table-wrap"><table class="data-table"><thead><tr><th>Categoria</th>${ms.map(k=>`<th>${esc(MONTH_SHORT(k))}${k===sel&&part?'*':''}</th>`).join('')}<th>Variação</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="tiny muted">▼ verde = reduziu, ▲ vermelho = aumentou, em relação ao mês anterior${part?'. *Mês em andamento: a variação compara com o mesmo período do mês passado.':'.'}</p></article>`}

// Gerenciar categorias: renomear, mesclar com outra de mesmo nome e excluir (os lançamentos ficam sem categoria).
let catManageOpen=false;
function renderCatManage(){const box=$('catManage');if(!box)return;if(!catManageOpen){box.innerHTML='';return}
  const own=categories.filter(c=>c.family_id),cnt=id=>history.filter(t=>t.category_id===id).length;
  const row=c=>`<div class="tx-row" style="flex-wrap:wrap;gap:8px"><div style="flex:1;min-width:160px"><input class="cm-name" data-cat="${c.id}" value="${esc(c.name)}" maxlength="60" style="width:100%"><small>${c.kind==='income'?'Receita':'Despesa'} · ${cnt(c.id)} lançamento(s)</small></div><button class="secondary compact" type="button" data-cmdel="${c.id}">Excluir</button></div>`;
  box.innerHTML=`<article class="panel"><div class="panel-heading"><div><h3>Categorias</h3><p class="muted">Troque o nome digitando e saindo do campo. Se o novo nome já existir, as duas são unidas. Ao excluir, os lançamentos ficam <b>sem categoria</b> (nenhum lançamento é apagado). Só o administrador pode alterar.</p></div></div>
  <h4>Despesas</h4>${own.filter(c=>c.kind==='expense').map(row).join('')||'<p class="muted">Nenhuma.</p>'}<h4>Receitas</h4>${own.filter(c=>c.kind==='income').map(row).join('')||'<p class="muted">Nenhuma.</p>'}</article>`}
async function catMove(fromId,toId){for(const [tb,col] of [['transactions','category_id'],['bank_import_review','final_category_id'],['budgets','category_id']]){
    const{error}=await client.from(tb).update({[col]:toId}).eq(col,fromId);if(error&&!(tb==='budgets'&&!toId))throw error}}
document.addEventListener('click',async e=>{const b=e.target.closest('#catManageBtn,[data-cmdel]');if(!b)return;
  if(b.id==='catManageBtn'){catManageOpen=!catManageOpen;renderCatManage();return}
  const c=categories.find(x=>x.id===b.dataset.cmdel);if(!c)return;
  if(!confirm(`Excluir a categoria "${c.name}"? Os lançamentos dela ficam sem categoria e os orçamentos dessa categoria são removidos.`))return;
  try{await client.from('budgets').delete().eq('category_id',c.id);await catMove(c.id,null);
    const{error}=await client.from('categories').delete().eq('id',c.id);if(error)throw error;
    toast('Categoria excluída.');await loadAll();renderCatManage()}catch(err){toast(err.code==='42501'?'Só o administrador pode excluir categorias.':'Não foi possível excluir: '+err.message)}});
document.addEventListener('change',async e=>{const s=e.target;if(!s.matches?.('.cm-name'))return;const c=categories.find(x=>x.id===s.dataset.cat),name=s.value.trim();
  if(!c||name===c.name)return;if(name.length<2){s.value=c.name;return toast('Digite um nome com pelo menos 2 letras.')}
  try{const same=categories.find(x=>x.id!==c.id&&x.kind===c.kind&&x.name.toLowerCase()===name.toLowerCase()&&x.family_id);
    if(same){if(!confirm(`Já existe "${same.name}". Unir "${c.name}" nela? Os lançamentos passam para "${same.name}".`)){s.value=c.name;return}
      await client.from('budgets').delete().eq('category_id',c.id);await catMove(c.id,same.id);const{error}=await client.from('categories').delete().eq('id',c.id);if(error)throw error;toast('Categorias unidas.')}
    else{const{error}=await client.from('categories').update({name}).eq('id',c.id);if(error)throw error;toast('Nome da categoria salvo.')}
    await loadAll();renderCatManage()}catch(err){s.value=c.name;toast(err.code==='42501'?'Só o administrador pode alterar categorias.':'Não foi possível salvar: '+err.message)}});

// Lista do que compõe o valor em aberto dos cartões: compras mais recentes primeiro, até chegar no saldo informado pelo banco.
// Estimativa de faturas: fechamento = dia informado (ou 8 dias antes do vencimento, se ainda não informado).
const isoD=d=>d.toISOString().slice(0,10),mkD=(y,m,day)=>{const l=new Date(Date.UTC(y,m+1,0)).getUTCDate();return new Date(Date.UTC(y,m,Math.min(day,l),12))};
function closeDayOf(c){if(c.closing_day)return Number(c.closing_day);const d=Number(c.due_day||10),off=/ultraviolet|nubank/i.test(c.name||'')?7:8;return ((d-off-1+31)%31)+1}
function billCycles(close,due,today,ov){ov=ov||{};const T=new Date(today+'T12:00:00Z'),y=T.getUTCFullYear(),m=T.getUTCMonth(),cl=[];
  for(let k=-3;k<=2;k++){const ym=new Date(Date.UTC(y,m+k,1)).toISOString().slice(0,7);cl.push(mkD(y,m+k,ov[ym]||close))}cl.sort((p,q)=>p-q);
  const dueFor=C=>{let d=mkD(C.getUTCFullYear(),C.getUTCMonth(),due);if(d<=C)d=mkD(C.getUTCFullYear(),C.getUTCMonth()+1,due);return d};
  const i1=cl.findLastIndex(C=>C<=T);return{c0:cl[i1-1],c1:cl[i1],c2:cl[i1+1],d1:dueFor(cl[i1]),d2:dueFor(cl[i1+1]),cm1:cl[i1-2]}}
const baseKey=(d,v)=>String(d).toUpperCase().replace(/PARC(ELA)?\.?\s*\d+\s*\/\s*\d+/g,'').replace(/\b\d{1,2}\/\d{1,2}\b/g,'').replace(/[^A-Z]/g,'').slice(0,14)+'|'+Math.round(v);
function billEstimate(g,items,today){const c=g[0],bills=cardBills.filter(b=>g.some(x=>x.id===b.account_id)&&b.closing_date).sort((p,q)=>String(q.due_date).localeCompare(String(p.due_date))),auto=bills.length>0,
  close=auto?Number(String(bills[0].closing_date).slice(8,10)):closeDayOf(c),due=Number(c.due_day||10),ov={...(c.closing_overrides||{})},cy=(bills.forEach(b=>{ov[String(b.closing_date).slice(0,7)]=Number(String(b.closing_date).slice(8,10))}),billCycles(close,due,today,ov)),B=Number(c.balance);
  const nu=true,inW=(lo,hi)=>items.filter(it=>nu?(it.d>=isoD(lo)&&it.d<isoD(hi)):(it.d>isoD(lo)&&it.d<=isoD(hi))),sum=l=>l.reduce((s,x)=>s+x.v,0);
  const prev=inW(cy.c0,cy.c1),prev2=inW(cy.cm1,cy.c0),cur=inW(cy.c1,cy.c2);
  const bankBill=cardBills.filter(b=>g.some(x=>x.id===b.account_id)&&b.due_date===isoD(cy.d1)),closed=bankBill.length?bankBill.reduce((s,b)=>s+Number(b.total_amount),0):sum(prev),paidAlready=cy.d1<new Date(today+'T12:00:00Z'),curSum=sum(cur),have=new Set(cur.map(x=>baseKey(x.desc,x.v)));
  const proj=[];const k2=new Set(prev2.map(x=>baseKey(x.desc,x.v)));
  for(const it of prev){const k=baseKey(it.desc,it.v);if(have.has(k))continue;const pm=String(it.desc).match(/PARC(?:ELA)?\.?\s*(\d{1,2})\s*\/\s*(\d{1,2})/i);
    if(pm){if(+pm[1]<+pm[2]){proj.push({desc:it.desc,v:it.v,why:'parcela '+(+pm[1]+1)+'/'+pm[2]});have.add(k)}}
    else if(k2.has(k)){proj.push({desc:it.desc,v:it.v,why:'assinatura mensal'});have.add(k)}}
  return{auto,fromBank:bankBill.length>0,ov,vr:!!c.closing_variable,nu,cy,close,due,closed,paidAlready,curSum,proj,projSum:sum(proj),B,fixed:!!c.closing_day,conf:g.every(x=>x.closing_confirmed),ids:g.map(x=>x.id)}}
function estimateHtml(g,items){const today=isoD(new Date()),e=billEstimate(g,items,today),f=d=>formatDate(isoD(d)),tot=e.curSum+e.projSum;
  const row=(t,s,v,x='')=>`<div class="tx-row"><div><strong>${t}</strong><small>${s}</small></div><strong>${v}</strong></div>${x}`;
  const projList=e.proj.length?`<details style="margin:2px 0 6px"><summary class="tiny muted">Ver o que está previsto (${e.proj.length})</summary>${e.proj.map(p=>`<div class="tx-row"><div><strong>${esc(p.desc)}</strong><small>${p.why}</small></div><strong>${money(p.v)}</strong></div>`).join('')}</details>`:'';
  return `<div style="background:rgba(197,164,91,.12);border-radius:10px;padding:8px 10px;margin:6px 0">
    <p class="tiny" style="margin:0 0 4px"><b>Estimativa das faturas</b> · ${e.vr?'fechamento variável':'fecha todo dia '+e.close}${e.conf?'':(e.fixed?' (estimado, confirme abaixo)':' (valor padrão, ajuste abaixo)')} · vence todo dia ${e.due}</p>
    ${e.paidAlready?'':row('Fatura fechada em '+f(e.cy.c1)+(e.fromBank?' · valor do banco':''),'Vence em '+f(e.cy.d1)+' · compras de '+f(e.nu?e.cy.c0:new Date(e.cy.c0.getTime()+864e5))+' a '+f(e.nu?new Date(e.cy.c1.getTime()-864e5):e.cy.c1),money(e.closed))}
    ${row('Fatura aberta (fecha em '+f(e.cy.c2)+')','Vence em '+f(e.cy.d2)+' · lançado até agora '+money(e.curSum)+(e.projSum?' + previsto '+money(e.projSum):''),'≈ '+money(tot),projList)}
    <p class="tiny muted" style="margin:4px 0">O banco informa ${money(e.B)} em aberto no total; a estimativa soma ${money((e.paidAlready?0:e.closed)+tot)}. Previsto = parcelas seguintes e assinaturas que repetiram nos 2 ciclos anteriores; compras novas ainda não entram.</p>
    ${e.auto?`<p class="tiny muted" style="margin:4px 0">Datas de fechamento e valor da fatura fechada vêm direto do banco e se atualizam sozinhas a cada sincronização.</p>`
    :e.vr?`<div style="margin-top:6px;font-size:13px"><b>Fechamento variável.</b> Informe o dia em cada mês:<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:6px">${[e.cy.c1,e.cy.c2].map(C=>{const ym=C.toISOString().slice(0,7);return `<label>${C.toLocaleDateString('pt-BR',{month:'long',timeZone:'UTC'})}: dia <input type="number" inputmode="numeric" min="1" max="31" value="${C.getUTCDate()}" data-closeym="${ym}" style="width:92px;font-size:16px;padding:8px 10px;border:1px solid #c9c2ad;border-radius:8px;background:#fff"></label>`}).join('')}<button class="secondary compact" data-closevar="${e.ids.join(',')}" type="button">Salvar</button></div></div>`
    :e.conf?`<button class="secondary compact" data-closeedit type="button" style="font-size:12px;padding:4px 10px;margin-top:6px">Alterar dia do fechamento</button><span data-closebox hidden> <label style="font-size:13px">Dia do fechamento <input type="number" inputmode="numeric" min="1" max="31" value="${e.close}" data-closeday="${e.ids.join(',')}" style="width:92px;font-size:16px;padding:8px 10px;border:1px solid #c9c2ad;border-radius:8px;background:#fff"></label> <button class="secondary compact" data-closesave="${e.ids.join(',')}" type="button">Salvar</button></span>`
    :`<div style="margin-top:6px;font-size:13px"><label>Dia do fechamento <input type="number" inputmode="numeric" min="1" max="31" value="${e.close}" data-closeday="${e.ids.join(',')}" style="width:92px;font-size:16px;padding:8px 10px;border:1px solid #c9c2ad;border-radius:8px;background:#fff"></label> <button class="secondary compact" data-closesave="${e.ids.join(',')}" type="button">Salvar</button></div>`}
  </div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-closeedit]');if(!b)return;const s=b.nextElementSibling;if(s)s.hidden=false;b.hidden=true});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-closevar]');if(!b)return;const ids=b.dataset.closevar.split(','),acc=accounts.find(x=>x.id===ids[0]),ov={...(acc?.closing_overrides||{})};
  b.parentElement.querySelectorAll('[data-closeym]').forEach(i=>{const v=parseInt(i.value,10);if(v>=1&&v<=31)ov[i.dataset.closeym]=v});
  const{error}=await client.from('financial_accounts').update({closing_overrides:ov,closing_confirmed:true}).in('id',ids);if(error)return toast('Não foi possível salvar: '+error.message);
  accounts.forEach(x=>{if(ids.includes(x.id)){x.closing_overrides=ov;x.closing_confirmed=true}});toast('Fechamento salvo.');renderInvestments()});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-closesave]');if(!b)return;const ids=b.dataset.closesave.split(','),inp=b.parentElement.querySelector('[data-closeday]'),v=parseInt(inp.value,10);
  if(!(v>=1&&v<=31))return toast('Informe um dia entre 1 e 31.');const{error}=await client.from('financial_accounts').update({closing_day:v,closing_confirmed:true}).in('id',ids);
  if(error)return toast('Não foi possível salvar: '+error.message);accounts.forEach(x=>{if(ids.includes(x.id)){x.closing_day=v;x.closing_confirmed=true}});toast('Dia de fechamento salvo.');renderInvestments()});
function openCardsHtml(){const cards=accounts.filter(x=>x.account_type==='credit_card'&&x.balance!=null&&Number(x.balance)>0);if(!cards.length)return '';
  const groups={};for(const c of cards){const k=c.credit_limit?c.credit_limit+'|'+c.balance:c.id;(groups[k]=groups[k]||[]).push(c)}
  const blocks=Object.values(groups).map(g=>{const ids=new Set(g.map(c=>c.id)),B=Number(g[0].balance),nameOf=id=>accounts.find(x=>x.id===id)?.name||'Cartão';
    const items=[...history.filter(t=>ids.has(t.account_id)&&t.type==='expense'&&['normal','donation'].includes(t.movement_kind||'normal')).map(t=>({d:String(t.occurred_on),desc:t.description,v:Number(t.amount),acc:t.account_id,st:'ok'})),
      ...reviews.filter(r=>ids.has(r.account_id)&&r.suggested_type!=='income'&&r.suggested_movement!=='card_bill'&&autoKind(r)!=='card_bill').map(r=>({d:String(r.transaction_date),desc:r.description,v:Number(r.amount),acc:r.account_id,st:'wait'}))]
      .sort((x,y)=>y.d.localeCompare(x.d));
    // Corte: o que já foi coberto pela última fatura paga não está mais em aberto (a fatura fecha cerca de 10 dias antes do pagamento).
    const pays=history.filter(t=>ids.has(t.account_id)&&t.movement_kind==='card_bill').map(t=>String(t.occurred_on)).sort(),lastPay=pays.length?pays[pays.length-1]:null;
    const cut=lastPay?new Date(new Date(lastPay+'T12:00:00').getTime()-10*864e5).toISOString().slice(0,10):new Date(Date.now()-40*864e5).toISOString().slice(0,10);
    const shown=items.filter(it=>it.d>cut);let acc=shown.reduce((s,it)=>s+it.v,0);
    const diff=B-acc,cutTxt=formatDate(cut),due=g[0].due_day?'vence dia '+g[0].due_day:'',limit=g[0].credit_limit?`limite ${money(g[0].credit_limit)}`:'';
    return `<article class="panel"><div class="panel-heading"><div><h3>${g.map(c=>esc(c.name.replace(/ ••••.*/,'')+' '+(c.name.match(/••••\s*\d+/)||[''])[0])).join(' + ')}</h3><p class="muted">Em aberto: <b>${money(B)}</b>${due?' · '+due:''}${limit?' · '+limit:''}${g.length>1?' · limite compartilhado, valor contado uma vez':''}</p></div></div>
    ${estimateHtml(g,items)}
    ${shown.length?shown.map(it=>`<div class="tx-row"><div><strong>${esc(it.desc)}</strong><small>${formatDate(it.d)}${parcelTag(it.desc)}${g.length>1?' · '+esc(nameOf(it.acc).match(/••••\s*\d+/)?.[0]||''):''}${it.st==='wait'?' · aguardando sua classificação':''}</small></div><strong class="negative">${money(it.v)}</strong></div>`).join(''):'<div class="empty-state">O banco ainda não detalhou as compras deste cartão.</div>'}
    <p class="tiny muted">Compras desde ${cutTxt} (depois da última fatura paga): ${money(acc)}${diff>0.01?` · O banco informa ${money(B)} em aberto; a diferença de ${money(diff)} costuma ser de parcelas futuras (ex.: Vivo 12/21, anuidade 11/12) e de compras que o banco ainda não enviou`:''}</p></article>`});
  return `<h3 style="margin:16px 0 8px">Cartões de crédito em aberto</h3>`+blocks.join('')}

document.addEventListener('click',e=>{const m=e.target.closest('#expenseTotal');if(!m||!m.closest('.metric'))return;monthsSel=month();renderMonths();navigate('months');window.scrollTo({top:0})});
document.addEventListener('DOMContentLoaded',()=>{const m=$('expenseTotal')?.closest('.metric');if(m){m.style.cursor='pointer';const s=m.querySelector('small');if(s)s.textContent='Saídas registradas · toque para ver todas'}});

// Gasto extraordinário: continua contando como despesa, mas é mostrado à parte para comparar o gasto recorrente.
async function markExtra(ids,val){const{error}=await client.from('transactions').update({is_extraordinary:val}).in('id',ids);if(error)return toast('Não foi possível salvar: '+error.message);
  for(const id of ids){const t=transactions.find(x=>x.id===id);if(t)t.is_extraordinary=val;const h=history.find(x=>x.id===id);if(h)h.is_extraordinary=val}
  toast(ids.length>1?ids.length+(val?' marcados como extraordinários.':' desmarcados.'):(val?'Marcado como extraordinário.':'Desmarcado.'));renderDashboard();renderMonths()}
document.addEventListener('click',async e=>{const b=e.target.closest('#bulkExtraBtn,#bulkExtraOff');if(!b)return;
  const ids=listedTx().filter(t=>t.type==='expense'&&['normal','donation'].includes(t.movement_kind||'normal')).map(t=>t.id);if(!ids.length)return toast('Nenhuma despesa na lista.');
  if(!confirm(`${b.id==='bulkExtraBtn'?'Marcar':'Desmarcar'} ${ids.length} despesa(s) da lista como extraordinárias?`))return;await markExtra(ids,b.id==='bulkExtraBtn');renderTransactions()});

// Seletor de mês da tela inicial (também vale para Orçamentos e Vilões financeiros).
function renderMonthPicker(){const el=$('monthLabel');if(!el)return;const v=vmonth(),cur=month();
  el.innerHTML=`<button type="button" class="secondary compact" data-vm="-1" aria-label="Mês anterior">◀</button> <span data-vm="0" style="cursor:pointer;text-transform:capitalize;padding:0 6px">${esc(MONTH_FULL(v))}</span> <button type="button" class="secondary compact" data-vm="1" aria-label="Próximo mês"${v>=cur?' disabled':''}>▶</button>`}
document.addEventListener('click',e=>{const b=e.target.closest('#monthLabel [data-vm]');if(!b||b.disabled)return;const d=Number(b.dataset.vm),cur=month();
  let v=d===0?cur:shiftMonth(vmonth(),d);if(v>cur)v=cur;viewMonth=v===cur?null:v;renderMonthPicker();renderDashboard();renderBudgets();renderInsights()});

// ===== Alertas, contas fixas, fluxo de caixa, resumo mensal e exportação =====
const localToday=()=>new Date(Date.now()-4*3600e3).toISOString().slice(0,10); // horário de Manaus/Cuiabá (UTC-4)
const daysTo=iso=>Math.round((new Date(iso+'T12:00:00Z')-new Date(localToday()+'T12:00:00Z'))/864e5);
const accName=id=>(accounts.find(x=>x.id===id)?.name||'Cartão').replace(/\s*••••\s*/,' ••');
const isCardAcc=id=>accounts.find(x=>x.id===id)?.account_type==='credit_card';
const fixKey=d=>String(d||'').toUpperCase().replace(/PARC(ELA)?\.?\s*\d+\s*\/\s*\d+/g,'').replace(/[^A-Z]/g,'').slice(0,12);

// Contas que se repetem todo mês (aluguel, consórcio, assinaturas, salário...): aparecem em 2 dos 3 meses anteriores, no máximo ~1 vez por mês.
function detectRecurring(){const now=localToday(),cur=now.slice(0,7),prevMonths=[1,2,3].map(k=>{const d=new Date(now.slice(0,7)+'-15T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-k);return d.toISOString().slice(0,7)});
  const by={};
  for(const t of history){if(!['normal','donation'].includes(t.movement_kind||'normal'))continue;const m=String(t.occurred_on).slice(0,7);if(m!==cur&&!prevMonths.includes(m))continue;
    const dm=String(t.description||'').match(/\bDES:?\s+(.+?)\s+\d{1,2}\/\d{2}\b/i),k=t.type+'|'+(dm?'P'+dm[1].toUpperCase().replace(/[^A-Z]/g,'').slice(0,14):fixKey(t.description));if(k.length<6)continue;((by[k]=by[k]||{type:t.type,desc:t.description,months:{}}).months[m]=by[k].months[m]||[]).push(t)}
  const out=[],med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};
  for(const [rk,o] of Object.entries(by)){const pm=prevMonths.filter(m=>o.months[m]);if(pm.length<2)continue;
    // Última parcela já paga (banco informa 12/12, ou a descrição termina em 12/12): não volta no mês seguinte.
    {const all=Object.values(o.months).flat().sort((x,y)=>String(y.occurred_on).localeCompare(String(x.occurred_on))),L=all[0];if(L&&String(L.occurred_on).slice(0,7)!==cur){const dm0=/\bDES:|\bPIX\b/i.test(L.description||'');const mm=!dm0&&String(L.description||'').match(/\b(\d{1,2})\s*\/\s*(\d{1,2})\s*$/);if((L.installment_total>1&&L.installment_number>=L.installment_total)||(mm&&Number(mm[2])>1&&Number(mm[1])>=Number(mm[2])))continue}}
    // Marcada por vocês como "não vai se repetir" (volta a valer se a cobrança aparecer de novo depois da marcação).
    {const ds=dismissed[rk];if(ds){const back=Object.values(o.months).flat().some(t=>String(t.occurred_on)>ds.slice(0,10));if(!back)continue}}
    if(pm.some(m=>o.months[m].length>2))continue;
    const sums=pm.map(m=>o.months[m].reduce((s,t)=>s+Number(t.amount),0)),amt=med(sums);if(amt<25)continue;
    // Conta fixa de verdade: valor estável e (categoria fixa, parcela, nome típico de conta ou mesmo dia e mesmo valor). Compras esporádicas (mercado, lojas, farmácia, Pix variados) ficam de fora.
    const first=o.months[pm[0]][0],cat=categories.find(c=>c.id===first.category_id),isFixedCat=cat?.cost_behavior==='fixed',isParc=/parc(ela)?\.?\s*\d+\s*\/\s*\d+/i.test(first.description),nameFix=/conta de|consorc|assinatura|netflix|microsoft|vercel|starlink|anuidade|darf|aluguel|seguro|plano|mensalidade|salario|pensao|rendimento|google|youtube|spotify|prime|anthropic/i.test(String(first.description).normalize('NFD').replace(/[\u0300-\u036f]/g,'')),
      days=pm.map(m=>Number(String(o.months[m][0].occurred_on).slice(8,10))),dspread=Math.max(...days)-Math.min(...days);
    const tol=(isFixedCat||nameFix)?0.4:0.02,stable=(t0=>t0)(sums.filter(v=>v>=amt*(1-tol)&&v<=amt*(1+tol)).length>=2)||(o.type==='income'&&nameFix);if(!stable)continue;if(!(isFixedCat||isParc||nameFix||dspread<=3))continue;
    const day=med(pm.map(m=>Number(String(o.months[m][0].occurred_on).slice(8,10)))),paid=o.months[cur]||null,sample=o.months[pm[0]][0];
    out.push({key:rk,type:o.type,name:sample.description.replace(/\s+/g,' ').trim().slice(0,40),amt:(o.type==='income'&&nameFix&&Math.max(...sums)>amt*1.4)?Math.min(...sums):amt,last:(()=>{const ks=Object.keys(o.months).sort(),k=ks[ks.length-1];return o.months[k].reduce((a,t)=>a+Number(t.amount),0)})(),avg:(()=>{const ps=paid?paid.reduce((s,t)=>s+Number(t.amount),0):null,all=ps!=null?[...sums,ps]:sums;return all.reduce((a,b)=>a+b,0)/all.length})(),nm:pm.length+(paid?1:0),day,paid:paid?paid.reduce((s,t)=>s+Number(t.amount),0):null,card:isCardAcc(sample.account_id),catFixed:isFixedCat,isParc})}
  return out.sort((a,b)=>a.day-b.day)}

function billPaid(b){return history.some(t=>t.movement_kind==='card_bill'&&t.account_id===b.account_id&&Math.abs(Number(t.amount)-Number(b.total_amount))<0.01&&String(t.occurred_on)>=addDays(b.due_date,-10))}
function addDays(iso,n){const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
const bankCash=()=>accounts.filter(a=>a.account_type==='bank_account'&&a.balance!=null).reduce((s,a)=>s+Number(a.balance),0);
const openBills=()=>cardBills.filter(b=>Number(b.total_amount)>0&&daysTo(b.due_date)>=-1&&!billPaid(b)).sort((x,y)=>String(x.due_date).localeCompare(String(y.due_date)));

function alertsList(){const L=[],ob=openBills();
  // 1) Faturas vencendo (até 5 dias) e saldo
  const soon=ob.filter(b=>daysTo(b.due_date)<=5);
  for(const b of soon){const n=daysTo(b.due_date);L.push({lvl:n<=1?'bad':'warn',t:`Fatura ${esc(accName(b.account_id))} ${n<=0?'vence hoje':n===1?'vence amanhã':'vence em '+n+' dias'} (${formatDate(b.due_date)}): <b>${money(b.total_amount)}</b>`})}
  if(soon.length){const tot=soon.reduce((s,b)=>s+Number(b.total_amount),0),cash=bankCash();if(cash<tot)L.push({lvl:'bad',t:`O saldo em contas (${money(cash)}) não cobre as faturas dos próximos dias (${money(tot)}).`})}
  // 2) Créditos no cartão e lançamentos repetidos
  const cr=reviews.filter(r=>isCardAcc(r.account_id)&&!r.suggested_type&&r.suggested_movement!=='card_bill'&&autoKind(r)!=='card_bill');
  {const aw=transactions.filter(t=>t.awaiting_bank&&String(t.occurred_on)<=addDays(localToday(),-7));if(aw.length)L.push({lvl:'warn',t:`${aw.length} nota(s) lançada(s) há mais de 7 dias ainda sem a compra correspondente no banco (${money(aw.reduce((s,t)=>s+Number(t.amount),0))}): ${aw.slice(0,3).map(t=>esc(t.description)).join(', ')}. Se foi paga em dinheiro ou em outra conta, marque como paga.`})}
  {const aw=transactions.filter(t=>t.awaiting_bank&&t.source==='receipt_ai');for(const t of aw){const v=Number(t.amount),dt=new Date(t.occurred_on+'T12:00:00').getTime();const near=reviews.filter(r=>r.suggested_type!=='income'&&(!t.account_id||r.account_id===t.account_id)&&Math.abs(new Date(String(r.transaction_date).slice(0,10)+'T12:00:00').getTime()-dt)<=5*864e5);const exact=near.filter(r=>Math.abs(Math.abs(Number(r.amount))-v)<0.01);if(exact.length>=2)L.push({lvl:'warn',t:`A nota "${esc(t.description)}" (${money(v)}) aparece <b>${exact.length} vezes</b> no banco com o mesmo valor. Pode ser cobrança em duplicidade.`});else if(!exact.length){const diff=near.find(r=>{const x=Math.abs(Number(r.amount));return x>0&&Math.abs(x-v)>=0.01&&Math.abs(x-v)<=v*0.25});if(diff)L.push({lvl:'warn',t:`A nota "${esc(t.description)}" foi de <b>${money(v)}</b>, mas o banco cobrou <b>${money(Math.abs(Number(diff.amount)))}</b> (${esc(diff.description)}). Confira se houve juros, taxa ou cobrança errada.`})}}}
  if(cr.length)L.push({lvl:'warn',t:`${cr.length} crédito(s) de cartão aguardando classificação (${money(cr.reduce((s,r)=>s+Number(r.amount),0))}). Podem ser <b>estornos</b>: não registre como despesa.`});
  const lim=addDays(localToday(),-45),rep={};
  for(const t of history){if(t.type!=='expense'||!['normal','donation'].includes(t.movement_kind||'normal')||!isCardAcc(t.account_id)||String(t.occurred_on)<lim)continue;const k=t.occurred_on+'|'+t.description+'|'+t.amount;(rep[k]=rep[k]||[]).push(t)}
  for(const l of Object.values(rep)){if(l.length>=3)L.push({lvl:'warn',t:`"${esc(l[0].description)}" de ${money(l[0].amount)} aparece ${l.length} vezes em ${formatDate(l[0].occurred_on)} no cartão. Pode ser compra parcelada ou estornada que o banco lançou de uma vez.`})}
  // Banco que pede nova autorização ou parou de sincronizar
  for(const cn of connections){const st=String(cn.item_status||'').toUpperCase(),old=cn.last_synced_at&&(Date.now()-new Date(cn.last_synced_at).getTime())>3*864e5,bad=/LOGIN_ERROR|OUTDATED|WAITING_USER|INVALID|CREDENTIALS|ERROR/.test(st)||/\b(401|403|404|410)\b/.test(String(cn.sync_error||''));
    if(bad||old)L.push({lvl:'bad',t:`O banco <b>${esc(cn.institution||'conectado')}</b> precisa ser reconectado${old&&!bad?' (sem sincronizar há mais de 3 dias)':''}. Refaça a autorização no MeuPluggy e conecte de novo em <b>Contas e cartões</b>. Enquanto isso, os lançamentos novos não chegam.`})}
  {const stale=connections.filter(cn=>cn.last_synced_at&&Date.now()-new Date(cn.last_synced_at).getTime()>30*36e5&&Date.now()-new Date(cn.last_synced_at).getTime()<=3*864e5);if(stale.length)L.push({lvl:'warn',t:`⏱ A sincronização do banco <b>${stale.map(c=>esc(c.institution||'conectado')).join(', ')}</b> está atrasada (última há mais de 30 horas). Os lançamentos novos podem demorar a aparecer. Abra <b>Contas e cartões</b> e toque em sincronizar se precisar agora.`})}
  for(const x of saldoAlerts())L.push(x);for(const x of manualInvAlerts())L.push(x)
  // 3) Orçamento perto do limite
  const spend=monthTx().filter(t=>t.type==='expense');
  for(const b of budgets){const lim2=Number(b.amount);if(!(lim2>0))continue;const used=spend.filter(t=>t.category_id===b.category_id&&(!b.member_user_id||t.member_user_id===b.member_user_id)).reduce((s,t)=>s+Number(t.amount),0),p=used/lim2*100;
    if(p>=100)L.push({lvl:'bad',t:`Orçamento de <b>${esc(b.categories?.name||'categoria')}</b> estourou: ${money(used)} de ${money(lim2)} (${Math.round(p)}%).`});
    else if(p>=80)L.push({lvl:'warn',t:`Orçamento de <b>${esc(b.categories?.name||'categoria')}</b> em ${Math.round(p)}%: ${money(used)} de ${money(lim2)}.`})}
  return L}
function renderAlerts(){const box=$('alertsBox');if(!box)return;const L=alertsList().concat(anomalies());
  box.innerHTML=L.length?`<div class="panel" style="margin:10px 0;padding:10px 14px"><strong>Atenção</strong>${L.map(a=>`<p class="tiny" style="margin:6px 0;padding-left:8px;border-left:3px solid ${a.lvl==='bad'?'#b3402a':'#c5a45b'}">${a.t}</p>`).join('')}</div>`:''}

function fixedHtml(){const R=detectRecurring();if(!R.length)return '';const mm=localToday().slice(0,7),exp=R.filter(r=>r.type==='expense'),inc=R.filter(r=>r.type==='income');
  const row=r=>`<div class="tx-row"><div><strong>${esc(r.name)}</strong><small>costuma cair dia ${r.day}${r.card?' · no cartão':''}</small></div><div style="text-align:right"><strong>${money(r.paid??r.amt)}</strong><br><small class="${r.paid!=null?'positive':'muted'}">${r.paid!=null?'✓ já lançado':'ainda não lançado'}</small>${r.paid==null?`<br><button class="link" data-dis="${esc(r.key)}" data-nm="${esc(r.name)}" style="font-size:12px;background:none;border:0;color:#b64d43;padding:2px 0;cursor:pointer">não vai se repetir</button>`:''}</div></div>`;
  const pend=exp.filter(r=>r.paid==null),sp=pend.reduce((s,r)=>s+r.amt,0);
  return `<details class="panel" style="margin:10px 0"><summary><strong>Contas fixas do mês</strong> <span class="tiny muted">· ${exp.length-pend.length} de ${exp.length} lançadas${pend.length?' · faltam '+money(sp):''}</span></summary>
    ${exp.map(row).join('')}${inc.length?`<h4 style="margin:12px 0 4px">Entradas que se repetem</h4>${inc.map(row).join('')}`:''}
    <p class="tiny muted">Detectadas pelo histórico: o que se repetiu em pelo menos 2 dos últimos 3 meses.</p></details>`}

function cashHtml(){const R=detectRecurring(),now=localToday(),end=new Date(now.slice(0,4),Number(now.slice(5,7)),0).getDate(),endISO=now.slice(0,7)+'-'+String(end).padStart(2,'0'),today=Number(now.slice(8,10));
  const cash=bankCash(),bills=openBills().filter(b=>b.due_date<=endISO),billsSum=bills.reduce((s,b)=>s+Number(b.total_amount),0);
  const fixedPend=R.filter(r=>r.type==='expense'&&!r.card&&r.paid==null&&r.day>=today),fixSum=fixedPend.reduce((s,r)=>s+r.amt,0);
  const incPend=R.filter(r=>r.type==='income'&&r.paid==null&&r.day>=today),incSum=incPend.reduce((s,r)=>s+r.amt,0);
  const end2=cash-billsSum-fixSum+incSum,row=(t,v,c)=>`<div class="tx-row"><div><strong>${t}</strong></div><strong class="${c||''}">${v}</strong></div>`;
  return `<details class="panel" style="margin:10px 0"><summary><strong>Fluxo de caixa até o fim do mês</strong> <span class="tiny muted">· sobra estimada ${money(end2)}</span></summary>
    ${row('Saldo hoje nas contas',money(cash))}
    ${row('Faturas a pagar este mês ('+bills.length+')','− '+money(billsSum),'negative')}
    ${row('Contas fixas que ainda vão cair ('+fixedPend.length+')','− '+money(fixSum),'negative')}
    ${row('Entradas esperadas ('+incPend.length+')','+ '+money(incSum),'positive')}
    ${row('Sobra estimada em '+formatDate(endISO),money(end2),end2>=0?'positive':'negative')}
    <p class="tiny muted">Não inclui gastos do dia a dia (mercado, combustível, compras novas) nem o que for pago no cartão de crédito. Contas fixas pagas no cartão já estão nas faturas.</p></details>`}

function summaryHtml(){const ag=monthAgg(),now=localToday(),d=new Date(now.slice(0,7)+'-15T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-1);const pk=d.toISOString().slice(0,7);d.setUTCMonth(d.getUTCMonth()-1);const pp=d.toISOString().slice(0,7),m=ag[pk];if(!m)return '';
  const q=ag[pp],net=m.income-m.expense,rate=m.income?net/m.income*100:0,cats=Object.entries(m.cats).sort((x,y)=>y[1]-x[1]).slice(0,3),top=[...m.list].sort((x,y)=>Number(y.amount)-Number(x.amount)).slice(0,3),open=Number(now.slice(8,10))<=7;
  const dv=q&&q.expense?((m.expense-q.expense)/q.expense*100):null;
  return `<details class="panel" style="margin:10px 0"${open?' open':''}><summary><strong>Resumo de ${MONTH_FULL(pk)}</strong> <span class="tiny muted">· ${rate>=20?'meta de 20% atingida':'economia de '+rate.toFixed(0)+'%'}</span></summary>
    <div class="tx-row"><div><strong>Receitas</strong></div><strong class="positive">${money(m.income)}</strong></div>
    <div class="tx-row"><div><strong>Despesas</strong><small>${dv==null?'':(dv>=0?'+':'−')+Math.abs(dv).toFixed(0)+'% em relação a '+MONTH_FULL(pp)}${m.extra?' · extraordinárias '+money(m.extra):''}</small></div><strong class="negative">${money(m.expense)}</strong></div>
    <div class="tx-row"><div><strong>Sobrou</strong><small>${rate.toFixed(0)}% da receita · meta 20%</small></div><strong class="${net>=0?'positive':'negative'}">${money(net)}</strong></div>
    <h4 style="margin:10px 0 4px">Maiores categorias</h4>${cats.map(([n,v])=>`<div class="tx-row"><div><strong>${esc(n)}</strong></div><strong>${money(v)}</strong></div>`).join('')}
    <h4 style="margin:10px 0 4px">Maiores gastos</h4>${top.map(t=>`<div class="tx-row"><div><strong>${esc(t.description)}</strong><small>${formatDate(t.occurred_on)}</small></div><strong>${money(t.amount)}</strong></div>`).join('')}</details>`}

// Gastos pagos em dinheiro ou VR no mês: já contam nas despesas e nas categorias; aqui só aparecem separados para dar visibilidade.
function cashVrHtml(){const L=monthTx().filter(t=>t.type==='expense'&&(t.payment_method==='dinheiro'||t.payment_method==='voucher'));if(!L.length)return '';
  const sum=k=>L.filter(t=>t.payment_method===k).reduce((s,t)=>s+Number(t.amount),0),din=sum('dinheiro'),vr=sum('voucher'),tot=din+vr;
  return `<details class="panel" style="margin:10px 0"><summary><strong>Pago em dinheiro e VR</strong> <span class="tiny muted">· ${money(tot)} no mês${din?' · dinheiro '+money(din):''}${vr?' · VR '+money(vr):''}</span></summary>
    ${L.sort((a,b)=>String(b.occurred_on).localeCompare(String(a.occurred_on))).slice(0,12).map(t=>`<div class="tx-row"><div><strong>${esc(t.description)}</strong><small>${esc(t.categories?.name||'Sem categoria')} · ${formatDate(t.occurred_on)} · ${t.payment_method==='voucher'?'VR':'dinheiro'}</small></div><strong class="negative">− ${money(t.amount)}</strong></div>`).join('')}
    <p class="tiny muted">Estes valores já estão incluídos nas despesas, nas categorias e no orçamento do mês. Aqui aparecem separados só para você saber quanto foi pago assim.</p></details>`}
function renderExtras(){try{renderAlerts();const b=$('extrasBox');if(b)b.innerHTML=goalHtml()+summaryHtml()+commitHtml()+cashHtml()+fixedHtml()+cashVrHtml();renderNew()}catch(e){console.warn('extras',e)}}

// Exporta todos os lançamentos (planilha que abre no Excel/Google Planilhas).
document.addEventListener('click',e=>{if(!e.target.closest('#exportCsv'))return;
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',KIND={normal:'Normal',transfer:'Transferência',card_bill:'Pagamento de fatura',donation:'Doação',investment:'Aplicação/resgate'};
  const rows=[['Data','Descrição','Valor','Tipo','Movimento','Categoria','Conta','Extraordinário'].map(q).join(';')];
  for(const t of [...history].sort((a,b)=>String(b.occurred_on).localeCompare(String(a.occurred_on))))rows.push([t.occurred_on,t.description,String(Number(t.amount).toFixed(2)).replace('.',','),t.type==='income'?'Receita':'Despesa',KIND[t.movement_kind||'normal']||t.movement_kind,catLabel(t),t.account_id?accName(t.account_id):'',t.is_extraordinary?'Sim':''].map(q).join(';'));
  const blob=new Blob(['﻿'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='lancamentos-'+localToday()+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast('Planilha gerada com '+history.length+' lançamentos.')});


// ===== Planejamento: parcelas a pagar, reserva de emergência, metas e orçamento sugerido =====
let goals=[],txFiles={};
function loadFiles(){if(!client||!family)return;client.from('transaction_files').select('*').eq('family_id',family).then(r=>{if(r.error)return;txFiles={};for(const f of r.data||[])(txFiles[f.transaction_id]=txFiles[f.transaction_id]||[]).push(f);renderTransactions()})}
function fileBtns(id){const n=(txFiles[id]||[]).length;return `<button class="text-button" type="button" data-attach="${id}" title="Anexar comprovante" style="padding:0;font-size:12px">📎 anexar</button>${n?` <button class="text-button" type="button" data-files="${id}" style="padding:0;font-size:12px">📄 ${n} comprovante${n>1?'s':''}</button>`:''}`}
function loadGoals(){if(!client||!family)return;client.from('family_goals').select('*').eq('family_id',family).order('created_at').then(r=>{if(r.error)return;goals=r.data||[];renderPlan()})}
const parcelOf=d=>{const s=String(d||''),m=s.match(/PARC(?:ELA)?\.?\s*(\d{1,2})\s*\/\s*(\d{1,2})/i)||s.match(/\b(\d{1,2})\/(\d{1,2})\s*$/);if(!m)return null;const n=+m[1],t=+m[2];return n&&t&&n<=t&&t<=99?[n,t]:null};
const MES=(iso)=>new Date(iso+'T12:00:00Z').toLocaleDateString('pt-BR',{month:'short',year:'2-digit',timeZone:'UTC'}).replace('.','').replace(' de ','/');
function debts(){const lim=addDays(localToday(),-75),g={};
  for(const t of history){if(t.type!=='expense'||!['normal','donation'].includes(t.movement_kind||'normal')||String(t.occurred_on)<lim)continue;const p=instOfTx(t)||parcelOf(t.description);if(!p)continue;
    const k=fixKey(t.description)+'|'+Math.round(Number(t.amount))+'|'+p[1]+'|'+t.account_id,o=g[k]||(g[k]={name:String(t.description).replace(/\s+/g,' ').replace(/\s*(BR|RIO VERDE|CUIABA|PRIMAVERA DO)\b.*$/i,'').trim().slice(0,38),t:p[1],amt:Number(t.amount),card:accName(t.account_id),by:{}}),e=o.by[p[0]]||(o.by[p[0]]={c:0,date:''});e.c++;if(String(t.occurred_on)>e.date)e.date=String(t.occurred_on)}
  // Compras iguais no mesmo cartão (mesmo valor e total de parcelas) viram séries separadas: cada série fica na sua parcela mais recente.
  const items=[];for(const o of Object.values(g)){const ns=Object.keys(o.by).map(Number),S=Math.max(...ns.map(n=>o.by[n].c));
    for(let sIdx=1;sIdx<=S;sIdx++){const n=Math.max(...ns.filter(x=>o.by[x].c>=sIdx));if(n>=o.t)continue;const d=o.by[n].date,left=o.t-n;items.push({name:o.name,n,t:o.t,amt:o.amt,date:d,card:o.card,left,end:addDays(d,30*left)})}}
  items.sort((a,b)=>a.end.localeCompare(b.end));
  const cont=detectRecurring().filter(r=>r.type==='expense'&&!r.isParc&&(r.catFixed||/consorc|financ|empr[eé]st|presta[cç]|alugu|seguro|condom|mensalidade|escola/i.test(r.name)));
  return{items,cont}}
function debtsHtml(){const{items,cont}=debts(),rem=items.reduce((s,x)=>s+x.amt*x.left,0),mo=items.reduce((s,x)=>s+x.amt,0)+cont.reduce((s,x)=>s+x.amt,0);
  if(!items.length&&!cont.length)return `<article class="panel"><h3>Parcelamentos e dívidas</h3><p class="muted">Nenhuma compra parcelada em andamento encontrada nos últimos 75 dias.</p></article>`;
  const months=[1,2,3,4,5,6,7,8,9,10,11,12].map(i=>{const d=new Date(localToday().slice(0,7)+'-15T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+i);const v=items.filter(x=>x.left>=i).reduce((s,x)=>s+x.amt,0)+cont.reduce((s,x)=>s+x.amt,0);return{k:d.toISOString().slice(0,10),v}}),mx=Math.max(1,...months.map(m=>m.v));
  return `<article class="panel"><h3>Parcelamentos e dívidas</h3><p class="muted">Comprometido por mês: <b>${money(mo)}</b> · ainda falta pagar em parcelas: <b>${money(rem)}</b></p>
    ${items.length?`<h4 style="margin:10px 0 4px">Parcelas nos cartões (${items.length})</h4>`:''}${items.map(x=>`<div class="tx-row"><div><strong>${esc(x.name)}</strong><small>parcela ${x.n}/${x.t} · faltam ${x.left} · termina em ${MES(x.end)} · ${esc(x.card)}</small></div><strong>${money(x.amt)}<small class="muted"> /mês</small></strong></div>`).join('')}
    ${cont.length?`<h4 style="margin:10px 0 4px">Contas fixas mensais (${cont.length})</h4>`:''}${cont.map(x=>`<div class="tx-row"><div><strong>${esc(x.name)}</strong><small>conta fixa · costuma cair dia ${x.day}</small></div><strong>${money(x.amt)}<small class="muted"> /mês</small></strong></div>`).join('')}
    <h4 style="margin:12px 0 4px">Comprometido nos próximos meses</h4>
    ${months.map(m=>`<div style="display:flex;align-items:center;gap:8px;margin:3px 0;font-size:13px"><span style="width:54px">${MES(m.k)}</span><div style="flex:1;background:#eee7d5;border-radius:6px;height:12px"><div style="width:${Math.round(m.v/mx*100)}%;background:#123c2f;height:12px;border-radius:6px"></div></div><b style="width:90px;text-align:right">${money(m.v)}</b></div>`).join('')}
    <p class="tiny muted">Quando uma parcela termina, o valor volta para o orçamento. Dados lidos das descrições do cartão (ex.: PARC 10/21).</p></article>`}

function monthlyEssential(){const ag=monthAgg(),cur=localToday().slice(0,7),ks=Object.keys(ag).filter(k=>k<cur).sort().slice(-3);if(!ks.length)return 0;return ks.reduce((s,k)=>s+ag[k].expense-ag[k].extra,0)/ks.length}
function reserveHtml(){const row=goals.find(g=>g.kind==='reserve'),mt=row?.months_target||6,avg=monthlyEssential(),res=investments.filter(i=>!['EQUITY','ETF'].includes(i.type)).reduce((s,i)=>s+Number(i.balance||0),0),cov=avg?res/avg:0,pct=Math.min(100,cov/mt*100),falta=Math.max(0,mt*avg-res);
  return `<article class="panel"><h3>Reserva de emergência</h3>
    <p class="muted">Sua reserva (renda fixa e fundos) cobre <b>${cov.toFixed(1).replace('.',',')} meses</b> das despesas recorrentes (${money(avg)}/mês). Meta: <b>${mt} meses</b>.</p>
    <div style="background:#eee7d5;border-radius:8px;height:16px;margin:8px 0"><div style="width:${pct.toFixed(0)}%;background:${cov>=mt?'#2e7d4f':'#c5a45b'};height:16px;border-radius:8px"></div></div>
    <p class="tiny">${cov>=mt?'Meta atingida. 🎉':'Faltam '+money(falta)+' para chegar a '+mt+' meses.'} Reserva considerada: ${money(res)}.</p>
    <label class="tiny muted">Meta em meses <input id="reserveMonths" type="number" min="1" max="36" value="${mt}" style="width:80px;font-size:16px;padding:6px"></label> <button class="secondary compact" id="reserveSave" type="button">Salvar meta</button></article>`}

function goalsHtml(){const L=goals.filter(g=>g.kind==='goal'),now=localToday();
  const card=g=>{const tgt=Number(g.target_amount)||0,sv=Number(g.saved_amount)||0,pct=tgt?Math.min(100,sv/tgt*100):0;let info='';
    if(g.target_date&&tgt){const m=Math.max(1,Math.round((new Date(g.target_date+'T12:00:00Z')-new Date(now+'T12:00:00Z'))/2629800000)),need=Math.max(0,(tgt-sv)/m),since=Math.max(1,(new Date(now+'T12:00:00Z')-new Date(g.created_at))/2629800000),pace=sv/since;
      info=`Prazo ${formatDate(g.target_date)} · guardar <b>${money(need)}/mês</b> (${m} meses)${sv>0?` · seu ritmo: ${money(pace)}/mês ${pace>=need?'✓ no ritmo':'— abaixo do necessário'}`:''}`}
    return `<div class="tx-row" style="flex-wrap:wrap"><div style="flex:1;min-width:200px"><strong>${esc(g.name)}</strong><small>${money(sv)} de ${money(tgt)} · ${pct.toFixed(0)}%</small><div style="background:#eee7d5;border-radius:6px;height:10px;margin:6px 0"><div style="width:${pct.toFixed(0)}%;background:#123c2f;height:10px;border-radius:6px"></div></div><small>${info}</small></div>
      <div style="display:flex;gap:6px;align-items:center"><input type="number" inputmode="decimal" placeholder="R$" data-goalamt="${g.id}" style="width:90px;font-size:16px;padding:6px"><button class="secondary compact" data-goaladd="${g.id}" type="button">Guardei</button><button class="text-button" data-goaldel="${g.id}" type="button" title="Excluir">×</button></div></div>`};
  return `<article class="panel"><h3>Metas e sonhos</h3>${L.length?L.map(card).join(''):'<p class="muted">Crie uma meta (viagem, reforma, carro...) e acompanhe quanto guardar por mês.</p>'}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:end"><label class="tiny muted">Nome<br><input id="goalName" placeholder="Viagem" style="font-size:16px;padding:8px;width:150px"></label><label class="tiny muted">Valor<br><input id="goalTarget" type="number" inputmode="decimal" style="font-size:16px;padding:8px;width:110px"></label><label class="tiny muted">Prazo<br><input id="goalDate" type="date" style="font-size:16px;padding:8px"></label><button class="primary compact" id="goalNew" type="button">Criar meta</button></div></article>`}

// Valor combinado por mês: o que passar disso é excesso (ex.: ajuda aos pais).
const CAPS=[[/ajuda financeira aos pais/i,500],[/damas das ac/i,50],[/mesada.*izadora/i,150]];
function budgetSuggestions(){const cur=localToday().slice(0,7),ag=monthAgg(),ks=Object.keys(ag).filter(k=>k<cur).sort().slice(-3),by={};
  for(const t of history){if(t.type!=='expense'||!['normal'].includes(t.movement_kind||'normal')||!t.category_id||t.is_extraordinary)continue;const k=String(t.occurred_on).slice(0,7);if(!ks.includes(k))continue;by[t.category_id]=(by[t.category_id]||0)+Number(t.amount)}
  const have=new Set(budgets.filter(b=>!b.member_user_id).map(b=>b.category_id)),out=[];
  for(const [cid,tot] of Object.entries(by)){const avg=tot/ks.length;if(avg<50||have.has(cid))continue;const c=categories.find(x=>x.id===cid),fixed=c?.cost_behavior==='fixed'||/alugu|consorc|financ|emprest|presta|parcel|seguro|condomin|escola|mensalidade|plano de saude|iptu|ipva/i.test(String(c?.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,''));const cap=(CAPS.find(([re])=>re.test(String(c?.name||'')))||[])[1];out.push({cid,name:c?.name||'Categoria',avg:cap?Math.min(avg,cap):avg,sug:cap||(fixed?Math.ceil(avg/10)*10:Math.round(avg*0.92/10)*10),fixed:fixed||!!cap,cap})}
  return out.sort((a,b)=>b.avg-a.avg).slice(0,15)}
function suggestHtml(){const S=budgetSuggestions();if(!S.length)return `<article class="panel"><h3>Orçamento sugerido</h3><p class="muted">Todas as categorias com gasto relevante já têm limite definido.</p></article>`;
  return `<article class="panel"><h3>Orçamento sugerido</h3><p class="muted">Pela média dos últimos 3 meses (sem gastos extraordinários): contas fixas (aluguel, consórcio, seguro, impostos…) mantêm o valor, sem pedir redução, e só as variáveis ficam 8% menores.</p>
    ${S.map(s=>`<div class="tx-row"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-sug="${s.cid}" data-val="${s.sug}" checked><span><strong>${esc(s.name)}</strong><small style="display:block">média ${money(s.avg)} · ${s.fixed?'fixa, não reduz':'variável, meta −8%'}</small></span></label><strong>${money(s.sug)}</strong></div>`).join('')}
    <button class="primary compact" id="sugApply" type="button" style="margin-top:8px">Aplicar selecionados em ${MONTH_FULL(month())}</button></article>`}

function renderPlan(){const b=$('planContent');if(!b)return;try{b.innerHTML=debtsHtml()+simHtml()+reserveHtml()+subsHtml()+goalsHtml()+irHtml()+suggestHtml()}catch(e){console.warn('plan',e);b.innerHTML='<div class="panel empty-state">Não foi possível montar o planejamento agora.</div>'}}
document.addEventListener('click',async e=>{const t=e.target;
  try{
  if(t.closest('#reserveSave')){const v=parseInt($('reserveMonths').value,10);if(!(v>=1&&v<=36))return toast('Informe de 1 a 36 meses.');const row=goals.find(g=>g.kind==='reserve');
    const r=row?await client.from('family_goals').update({months_target:v}).eq('id',row.id):await client.from('family_goals').insert({family_id:family,kind:'reserve',name:'Reserva de emergência',months_target:v});if(r.error)throw r.error;toast('Meta da reserva salva.');loadGoals()}
  else if(t.closest('#goalNew')){const name=$('goalName').value.trim(),tg=Number($('goalTarget').value),dt=$('goalDate').value||null;if(!name||!(tg>0))return toast('Informe o nome e o valor da meta.');
    const r=await client.from('family_goals').insert({family_id:family,kind:'goal',name,target_amount:tg,target_date:dt});if(r.error)throw r.error;toast('Meta criada.');loadGoals()}
  else if(t.closest('[data-goaladd]')){const id=t.closest('[data-goaladd]').dataset.goaladd,inp=document.querySelector(`[data-goalamt="${id}"]`),v=Number(inp.value);if(!(v>0))return toast('Informe quanto você guardou.');const g=goals.find(x=>x.id===id);
    const r=await client.from('family_goals').update({saved_amount:Number(g.saved_amount||0)+v}).eq('id',id);if(r.error)throw r.error;toast('Valor somado à meta.');loadGoals()}
  else if(t.closest('[data-goaldel]')){const id=t.closest('[data-goaldel]').dataset.goaldel,g=goals.find(x=>x.id===id);if(!confirm('Excluir a meta "'+(g?.name||'')+'"?'))return;const r=await client.from('family_goals').delete().eq('id',id);if(r.error)throw r.error;loadGoals()}
  else if(t.closest('#sugApply')){const sel=[...document.querySelectorAll('[data-sug]:checked')];if(!sel.length)return toast('Marque pelo menos uma categoria.');
    const rows=sel.map(i=>({family_id:family,category_id:i.dataset.sug,amount:Number(i.dataset.val),member_user_id:null,month:month()+'-01',created_by:session.user.id}));const r=await client.from('budgets').insert(rows);if(r.error)throw r.error;toast(rows.length+' limite(s) criado(s).');await loadAll()}
  }catch(err){toast('Não foi possível salvar: '+(err.message||err))}});

// ===== Modo discreto e senha (PIN) =====
function applyHideBtn(){const b=$('hideBtn');if(b)b.textContent=HIDE?'🙈':'👁'}
document.addEventListener('click',e=>{if(!e.target.closest('#hideBtn'))return;HIDE=!HIDE;try{localStorage.setItem('hide_values',HIDE?'1':'0')}catch(_){}applyHideBtn();renderAll()});
async function sha(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('fe:'+s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const pinHash=()=>{try{return localStorage.getItem('pin_hash')}catch(_){return null}};
function lockApp(){if(!pinHash()||document.getElementById('lockScreen'))return;const d=document.createElement('div');d.id='lockScreen';
  d.style.cssText='position:fixed;inset:0;z-index:9999;background:#123c2f;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center';
  d.innerHTML='<div style="font-size:42px;color:#f2c230">$</div><h2 style="margin:0">Família em Equilíbrio</h2><p style="margin:0;opacity:.8">Digite sua senha para abrir</p><input id="lockPin" type="password" inputmode="numeric" maxlength="8" autocomplete="off" style="font-size:28px;text-align:center;letter-spacing:8px;padding:10px;width:200px;border-radius:12px;border:0"><p id="lockErr" style="margin:0;color:#ffb4a8;min-height:20px"></p><button id="lockGo" style="font-size:18px;padding:10px 28px;border-radius:12px;border:0;background:#f2c230;color:#123c2f;font-weight:700">Entrar</button>';
  document.body.appendChild(d);const go=async()=>{if(await sha($('lockPin').value)===pinHash())d.remove();else{$('lockErr').textContent='Senha incorreta.';$('lockPin').value=''}};
  $('lockGo').onclick=go;$('lockPin').addEventListener('keydown',e=>{if(e.key==='Enter')go()});setTimeout(()=>$('lockPin')?.focus(),50)}
let hiddenAt=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=Date.now();else if(hiddenAt&&Date.now()-hiddenAt>120000)lockApp()});
document.addEventListener('DOMContentLoaded',()=>{applyHideBtn();lockApp()});
document.addEventListener('click',async e=>{if(e.target.closest('#pinSet')){const p=prompt('Nova senha do app (4 a 8 números):');if(p===null)return;if(!/^\d{4,8}$/.test(p))return toast('Use de 4 a 8 números.');try{localStorage.setItem('pin_hash',await sha(p));toast('Senha definida neste aparelho.');updatePinInfo()}catch(_){toast('Não foi possível salvar a senha neste navegador.')}}
  if(e.target.closest('#pinOff')){if(!pinHash())return;const p=prompt('Digite a senha atual para remover:');if(p===null)return;if(await sha(p)!==pinHash())return toast('Senha incorreta.');try{localStorage.removeItem('pin_hash')}catch(_){}toast('Senha removida.');updatePinInfo()}});
function updatePinInfo(){const el=$('pinInfo');if(el)el.textContent=pinHash()?'Senha ativa neste aparelho: o app pede a senha ao abrir e depois de 2 minutos fora da tela.':'Sem senha neste aparelho.'}
document.addEventListener('DOMContentLoaded',updatePinInfo);


// ===== Comprovantes (fotos e PDF anexados ao lançamento) =====
let attachTx=null;
document.addEventListener('click',async e=>{
  const at=e.target.closest('[data-attach]');
  if(at){attachTx=at.dataset.attach;let inp=document.getElementById('attachInput');if(!inp){inp=document.createElement('input');inp.type='file';inp.id='attachInput';inp.accept='image/*,application/pdf';inp.hidden=true;document.body.appendChild(inp);
      inp.addEventListener('change',async()=>{const f=inp.files[0];inp.value='';if(!f||!attachTx)return;if(f.size>10*1024*1024)return toast('Arquivo maior que 10 MB.');
        try{const safe=f.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-60),path=`${family}/${attachTx}/${Date.now()}-${safe}`;
          const up=await client.storage.from('comprovantes').upload(path,f,{contentType:f.type||'application/octet-stream'});if(up.error)throw up.error;
          const r=await client.from('transaction_files').insert({family_id:family,transaction_id:attachTx,path,name:f.name});if(r.error)throw r.error;toast('Comprovante anexado.');loadFiles()}catch(err){toast('Não foi possível anexar: '+(err.message||err))}})}
    inp.click();return}
  const fl=e.target.closest('[data-files]');
  if(fl){const id=fl.dataset.files,list=txFiles[id]||[];if(!list.length)return;const t=history.find(x=>x.id===id)||transactions.find(x=>x.id===id);
    const ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML=`<div style="background:#fff;border-radius:14px;padding:16px;max-width:420px;width:100%;max-height:80vh;overflow:auto"><h3 style="margin:0 0 4px">Comprovantes</h3><p class="tiny muted" style="margin:0 0 8px">${esc(t?.description||'')}</p><div id="ovList">Carregando…</div><button class="secondary" id="ovClose" type="button" style="margin-top:10px">Fechar</button></div>`;document.body.appendChild(ov);
    ov.addEventListener('click',async ev=>{if(ev.target===ov||ev.target.id==='ovClose')ov.remove();const d=ev.target.closest('[data-fdel]');if(d){if(!confirm('Excluir este comprovante?'))return;const f=list.find(x=>x.id===d.dataset.fdel);
        await client.storage.from('comprovantes').remove([f.path]);const r=await client.from('transaction_files').delete().eq('id',f.id);if(r.error)return toast('Não foi possível excluir.');ov.remove();loadFiles()}});
    const rows=[];for(const f of list){const s=await client.storage.from('comprovantes').createSignedUrl(f.path,600);rows.push(`<div class="tx-row"><div><strong>${esc(f.name||'arquivo')}</strong><small>${formatDate(String(f.created_at).slice(0,10))}</small></div><div><a href="${s.data?.signedUrl||'#'}" target="_blank" rel="noopener">Abrir</a> · <button class="text-button" data-fdel="${f.id}" type="button">Excluir</button></div></div>`)}
    const box=ov.querySelector('#ovList');if(box)box.innerHTML=rows.join('');return}
  if(e.target.closest('#backupList')){const box=$('backupBox');box.textContent='Carregando…';const r=await client.storage.from('backups').list(family,{limit:100,sortBy:{column:'name',order:'desc'}});
    if(r.error||!(r.data||[]).length){box.textContent=r.error?'Não foi possível listar: '+r.error.message:'Ainda não há backups. O primeiro é gerado no próximo domingo de madrugada.';return}
    const items=[];for(const f of r.data){const s=await client.storage.from('backups').createSignedUrl(`${family}/${f.name}`,600);items.push(`<div class="tx-row"><div><strong>${esc(f.name)}</strong></div><a href="${s.data?.signedUrl||'#'}" target="_blank" rel="noopener">Baixar</a></div>`)}box.innerHTML=items.join('')}
});

// ===== Avisos no celular (Web Push) =====
const VAPID_PUB='BKEOcEXSSBRAPlAf54f6c9aty6ZSKgM7FSJNMGF7AfbbYZdRmgBpLT8lBAkZBKvQfwF1LWUcrBda5RSPxY-2f6U';
const b64ToU8=s=>{const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from([...b].map(c=>c.charCodeAt(0)))};
function pushState(){const el=$('pushInfo');if(!el)return;if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window)){{const ua=navigator.userAgent,nav=/FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)|Version\/[\d.]+ Chrome/i.test(ua)?'um navegador interno de outro app (WhatsApp, Instagram, Gmail…)':/SamsungBrowser/i.test(ua)?'o Samsung Internet':/Firefox/i.test(ua)?'o Firefox':/EdgA|Edg\//.test(ua)?'o Edge':/OPR\//.test(ua)?'o Opera':/Brave/i.test(ua)?'o Brave':/Chrome/i.test(ua)?'o Chrome':'este navegador',falt=[!('serviceWorker'in navigator)&&'serviceWorker',!('PushManager'in window)&&'PushManager',!('Notification'in window)&&'Notification'].filter(Boolean).join(', ');
  el.textContent='Não foi possível ligar os avisos: você está em '+nav+' (falta: '+falt+'). Abra o endereço do app direto no Chrome (digite ou copie o link, sem abrir por dentro de outro app), instale em "Adicionar à tela inicial" e tente de novo.';const u=location.origin+location.pathname;el.insertAdjacentHTML('beforeend','<br><br><a class="primary compact" style="display:inline-block;text-decoration:none" href="intent://'+location.host+location.pathname+'#Intent;scheme=https;package=com.android.chrome;end">Abrir no Chrome</a> <button class="secondary compact" type="button" data-copylink="'+u+'">Copiar link</button>');return}}
  el.textContent=Notification.permission==='granted'?'Avisos ligados neste aparelho (faturas perto do vencimento e resumo mensal, por volta das 07h).':Notification.permission==='denied'?'Os avisos estão bloqueados nas configurações do navegador para este site.':'Avisos desligados neste aparelho.'}
document.addEventListener('DOMContentLoaded',pushState);
document.addEventListener('click',async e=>{
  if(e.target.closest('#pushOn')){try{if(!('serviceWorker'in navigator)||!('PushManager'in window))return toast('Este navegador não oferece avisos. Abra o app direto no Chrome e instale na tela inicial.');
      const perm=await Notification.requestPermission();if(perm!=='granted'){pushState();return toast('Permissão negada. Libere nas configurações do navegador.')}
      const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64ToU8(VAPID_PUB)});
      const j=sub.toJSON(),r=await client.from('push_subscriptions').insert({family_id:family,user_id:session.user.id,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth});
      if(r.error&&r.error.code!=='23505')throw r.error;pushState();toast('Avisos ligados neste aparelho.');
      reg.showNotification('Família em Equilíbrio',{body:'Pronto! Você vai receber avisos de fatura e o resumo do mês.',icon:'./assets/icon-192.png'})}catch(err){toast('Não foi possível ligar os avisos: '+(err.message||err))}}
  if(e.target.closest('#pushOff')){try{const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(sub){await client.from('push_subscriptions').delete().eq('endpoint',sub.endpoint);await sub.unsubscribe()}toast('Avisos desligados neste aparelho.');pushState()}catch(err){toast('Não foi possível desligar: '+(err.message||err))}}
});

// ===== v43: regras de categoria, comparativo, visão por pessoa, conferência de faturas, gasto fora do padrão =====
const kindOk=t=>['normal','donation'].includes(t.movement_kind||'normal');
function pmonth(m){const d=new Date(m+'-15T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-1);return d.toISOString().slice(0,7)}
const simKey=d=>words(d).slice(0,2).join(' ');
// 1) Ao corrigir uma categoria, oferece aplicar aos lançamentos parecidos (o app já aprende o padrão para os próximos).
async function offerSimilar(t,catId){
  try{if(!t||!catId||!kindOk(t))return;const key=simKey(t.description);if(key.length<5)return;
    const ids=transactions.filter(x=>x.id!==t.id&&x.type===t.type&&kindOk(x)&&x.category_id!==catId&&simKey(x.description)===key).map(x=>x.id);if(!ids.length)return;
    const name=categories.find(c=>c.id===catId)?.name||'esta categoria';
    if(!confirm(`Existem ${ids.length} outro(s) lançamento(s) parecidos com “${key}”. Mudar todos para “${name}”? Os próximos também serão sugeridos assim.`))return;
    for(let i=0;i<ids.length;i+=100){const r=await client.from('transactions').update({category_id:catId}).in('id',ids.slice(i,i+100));if(r.error)throw r.error}
    toast(ids.length+' lançamento(s) atualizados.');await loadAll()}catch(err){toast('Não foi possível aplicar aos parecidos: '+(err.message||err))}}
// Aprovar de uma vez os itens com sugestão confiável
function sugEligible(){return reviews.filter(r=>{if(r.bank_status==='pending'||dupOf(r))return false;if(isCardAcc(r.account_id)&&!r.suggested_type)return false;
  const type=r.suggested_type||'expense',ak=r.suggested_movement||autoKind(r),sug=suggestFor(r);if(ak)return true;if(!sug||sug.count<2)return false;
  if(sug.kind&&sug.kind!=='normal')return true;return !!(sug.cat&&categories.some(c=>c.id===sug.cat&&c.kind===(type==='income'?'income':'expense')))}).map(r=>{const type=r.suggested_type||'expense',ak=r.suggested_movement||autoKind(r),sug=suggestFor(r),kind=ak||(sug&&sug.kind)||'normal';
  return{r,type,kind,cat:kind==='normal'&&sug?sug.cat:null}})}
function renderSugBar(){let el=$('sugBar');if(!el){const l=$('reviewList');if(!l)return;l.insertAdjacentHTML('beforebegin','<div id="sugBar"></div>');el=$('sugBar')}
  const n=sugEligible().length;el.innerHTML=n?`<div class="notice" style="margin:8px 0"><b>${n}</b> lançamento(s) têm sugestão confiável (padrão repetido no histórico). <button class="primary compact" type="button" id="approveSug">Aprovar os ${n}</button></div>`:''}
// 2) Comparativo por categoria e 3) visão por pessoa
function cutoffFor(m){const t=localToday();return m===t.slice(0,7)?Number(t.slice(8,10)):99}
function sumsBy(m,cut,keyf,type='expense'){const o={};for(const t of transactions){if(t.type!==type||!kindOk(t)||String(t.occurred_on).slice(0,7)!==m||Number(String(t.occurred_on).slice(8,10))>cut)continue;const k=keyf(t);o[k]=(o[k]||0)+Number(t.amount)}return o}
function compareHtml(){const m=vmonth(),p=pmonth(m),cut=cutoffFor(m),a=sumsBy(m,cut,t=>t.categories?.name||'Sem categoria'),b=sumsBy(p,cut,t=>t.categories?.name||'Sem categoria');
  const keys=[...new Set([...Object.keys(a),...Object.keys(b)])].sort((x,y)=>Math.max(a[y]||0,b[y]||0)-Math.max(a[x]||0,b[x]||0)).slice(0,10);if(!keys.length)return '';
  const ta=Object.values(a).reduce((s,v)=>s+v,0),tb=Object.values(b).reduce((s,v)=>s+v,0),dl=(x,y)=>y>0?Math.round((x-y)/y*100):null;
  const row=k=>{const x=a[k]||0,y=b[k]||0,d=dl(x,y);return `<div class="tx-row"><div><strong>${esc(k)}</strong><small>antes: ${money(y)}</small></div><div style="text-align:right"><strong>${money(x)}</strong><br><small style="color:${x>y?'#b3402a':'#1d5a43'}">${d===null?(x>0?'novo':'—'):(d>0?'▲ +':d<0?'▼ ':'= ')+d+'%'}</small></div></div>`};
  return `<details class="panel" style="margin:10px 0"><summary><strong>Comparativo com o mês anterior</strong> <small class="muted">${money(ta)} contra ${money(tb)}${cut<99?' (até o dia '+cut+')':''}</small></summary>${keys.map(row).join('')}</details>`}
function peopleHtml(){const m=vmonth(),e=sumsBy(m,99,t=>t.member_user_id||'?'),i=sumsBy(m,99,t=>t.member_user_id||'?','income'),ids=[...new Set([...Object.keys(e),...Object.keys(i)])];if(ids.length<2)return '';
  return `<details class="panel" style="margin:10px 0"><summary><strong>Gastos por pessoa</strong> <small class="muted">quem lançou ou é o responsável</small></summary>${ids.map(id=>{const cats=sumsBy(m,99,t=>t.member_user_id===id?(t.categories?.name||'Sem categoria'):null);delete cats[null];const top=Object.entries(cats).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([k,v])=>esc(k)+' '+money(v)).join(' · ');
    return `<div class="tx-row"><div><strong>${esc(id==='?'?'Sem responsável':memberName(id))}</strong><small>${top||'—'}</small></div><div style="text-align:right"><strong class="negative">${money(e[id]||0)}</strong><br><small class="positive">+ ${money(i[id]||0)}</small></div></div>`}).join('')}</details>`}
// 4) Conferência: total da fatura do banco x lançamentos da janela [fechamento anterior, fechamento)
function billsCheckHtml(){const out=[];
  // Compra parcelada estornada: o total e as parcelas (marcados como transferência) não entram na fatura
  const skipSched=new Set();const byAcc={};for(const t of transactions)(byAcc[t.account_id]=byAcc[t.account_id]||[]).push(t);
  for(const acct of Object.values(byAcc)){for(const t of acct){if(t.movement_kind!=='transfer'||!(t.installment_total>1))continue;const n=t.installment_total;for(const u of acct)if(u.movement_kind==='transfer'&&!u.installment_total&&u.description===t.description&&Math.abs(Number(u.amount)-Number(t.amount)*n)<0.6)skipSched.add(u.id);skipSched.add(t.id)}}
  const today=localToday();
  for(const b of cardBills){if(!b.closing_date||String(b.closing_date).slice(0,10)>=today)continue;
    let s=0,n=0;
    if(transactions.some(t=>t.bill_id&&t.bill_id===b.external_id)){
      // Conferência exata: soma o que o banco diz pertencer a esta fatura.
      for(const t of transactions){if(t.bill_id!==b.external_id||t.movement_kind==='card_bill'||skipSched.has(t.id))continue;s+=t.type==='income'?-Number(t.amount):Number(t.amount);n++}
    }else{
      // Sem vínculo informado pelo banco: aproximação pelas datas de fechamento.
      const prev=cardBills.filter(x=>x.account_id===b.account_id&&x.closing_date&&String(x.closing_date)<String(b.closing_date)).map(x=>String(x.closing_date).slice(0,10)).sort().pop();if(!prev)continue;const c1=String(b.closing_date).slice(0,10);
      for(const t of transactions){if(t.account_id!==b.account_id||t.movement_kind==='card_bill'||skipSched.has(t.id)||(t.external_transaction_id&&pendIds.has(t.external_transaction_id)))continue;const d=String(t.occurred_on);if(d<prev||d>=c1)continue;s+=t.type==='income'?-Number(t.amount):Number(t.amount);n++}
    }
    const bank=Number(b.total_amount),diff=bank-s;if(Math.abs(diff)>=0.5)out.push({acc:accName(b.account_id),due:String(b.due_date).slice(0,10),bank,app:s,diff})}
  if(!out.length)return '';out.sort((a,b)=>b.due.localeCompare(a.due));
  return `<details class="panel" style="margin:10px 0"><summary><strong>Conferência das faturas</strong> <small class="muted">${out.length} diferença(s) entre o banco e os lançamentos</small></summary>${out.slice(0,6).map(o=>`<div class="tx-row"><div><strong>${esc(o.acc)}</strong><small>vencimento ${formatDate(o.due)} · banco ${money(o.bank)} · app ${money(o.app)}</small></div><strong class="${o.diff>0?'negative':'positive'}">${o.diff>0?'faltam ':'sobram '}${money(Math.abs(o.diff))}</strong></div>`).join('')}<p class="tiny muted">Diferenças pequenas costumam ser IOF, juros ou estornos lançados em outra data.</p></details>`}
// 5) Gasto fora do padrão (últimos 10 dias)
function anomalies(){const L=[],since=addDays(localToday(),-10),by={};
  for(const t of history){if(t.type!=='expense'||!kindOk(t))continue;const k=simKey(t.description);if(k.length<5)continue;(by[k]=by[k]||[]).push(t)}
  for(const [k,l] of Object.entries(by)){const rec=l.filter(t=>String(t.occurred_on)>=since);if(!rec.length)continue;const old=l.filter(t=>String(t.occurred_on)<since).map(t=>Number(t.amount)).sort((a,b)=>a-b);if(old.length<3)continue;
    if(old[old.length-1]>old[0]*1.5)continue; // valores muito variáveis (mercado, combustível, farmácia): não é possível dizer o que é "normal"
    const med=old[Math.floor(old.length/2)];for(const t of rec){const a=Number(t.amount);if(a>=100&&a>med*3)L.push({lvl:'warn',t:`"${esc(t.description)}" de <b>${money(a)}</b> em ${formatDate(t.occurred_on)} está bem acima do normal (costuma ser ${money(med)}).`})}}
  return L.slice(0,4)}
function renderNew(){try{let el=$('newBox');if(!el){const x=$('extrasBox');if(!x)return;x.insertAdjacentHTML('afterend','<div id="newBox"></div>');el=$('newBox')}el.innerHTML=forecastHtml()+compareHtml()+peopleHtml()+billsCheckHtml();renderSugBar()}catch(e){console.warn('new',e)}}
document.addEventListener('click',async e=>{const b=e.target.closest('#approveSug');if(!b)return;b.disabled=true;
  try{const L=sugEligible();if(!L.length)return;if(!confirm(`Aprovar ${L.length} lançamento(s) com a categoria sugerida? Você ainda pode corrigir depois em Lançamentos.`)){b.disabled=false;return}
    const rows=L.map(({r,type,kind,cat})=>{const c=categories.find(x=>x.id===cat);return{family_id:family,type,amount:Number(r.amount),description:r.description,category_id:cat||null,occurred_on:r.transaction_date,member_user_id:session.user.id,account_id:r.account_id,cost_behavior:c?.cost_behavior||(type==='income'?'income':'variable'),source:'bank_import',movement_kind:kind,payment_method:r.payment_method||null,counterparty:r.counterparty||null,external_transaction_id:r.external_transaction_id,installment_number:r.installment_number??null,installment_total:r.installment_total??null,created_by:session.user.id}});
    const ins=await client.from('transactions').insert(rows);if(ins.error)throw ins.error;
    for(const {r,type,kind,cat} of L){const u=await client.from('bank_import_review').update({review_status:'approved',final_type:type,final_movement:kind,final_category_id:cat||null,reviewed_by:session.user.id,reviewed_at:new Date().toISOString()}).eq('id',r.id);if(u.error)throw u.error}
    toast(L.length+' lançamento(s) aprovados.');await loadAll()}catch(err){toast('Não foi possível aprovar: '+(err.message||err));b.disabled=false}});

// ===== v44: previsão do mês, assinaturas, simulador "e se?" e imposto de renda =====
function ym(offset){const d=new Date(localToday().slice(0,7)+'-15T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+offset);return d.toISOString().slice(0,7)}
// Previsão do resultado do mês: o que já aconteceu + ritmo dos gastos variáveis + contas fixas e rendas esperadas ainda não lançadas.
function forecastHtml(){const now=localToday(),cur=now.slice(0,7),d=Number(now.slice(8,10)),N=new Date(now.slice(0,4),Number(now.slice(5,7)),0).getDate();if(d<3)return '';
  const ag=monthAgg()[cur];if(!ag)return '';const R=detectRecurring(),left=N-d;
  const fixedExp=R.filter(r=>r.type==='expense'&&r.paid==null&&r.day>d).reduce((s,r)=>s+r.amt,0),incPend=R.filter(r=>r.type==='income'&&r.paid==null&&r.day>d).reduce((s,r)=>s+r.amt,0);
  const recPaid=R.filter(r=>r.type==='expense'&&r.paid!=null).reduce((s,r)=>s+r.paid,0),varSoFar=Math.max(0,ag.expense-ag.extra-recPaid),pace=varSoFar/d,varLeft=pace*left;
  const expF=ag.expense+fixedExp+varLeft,incF=ag.income+incPend,res=incF-expF,row=(t,v,c)=>`<div class="tx-row"><div><strong>${t}</strong></div><strong class="${c||''}">${v}</strong></div>`;
  return `<details class="panel" style="margin:10px 0"><summary><strong>Previsão do mês</strong> <span class="tiny muted">· ${res>=0?'deve fechar no azul':'deve fechar no vermelho'}: ${money(res)}</span></summary>
    ${row('Receitas (recebido + esperado)',money(incF),'positive')}${row('Despesas já feitas',money(ag.expense),'negative')}${row('Contas fixas que ainda faltam',money(fixedExp),'negative')}${row('Gasto variável até o dia '+N+' (ritmo de '+money(pace)+'/dia)',money(varLeft),'negative')}
    ${row('Resultado estimado',money(res),res>=0?'positive':'negative')}<p class="tiny muted">Estimativa: não inclui itens extraordinários nem faturas de cartão (que já entram como gastos no dia da compra).</p></details>`}
// Assinaturas: cobranças mensais de serviços
const SUBRE=/netflix|spotify|youtube|google|microsoft|amazon\s*prime|amazonprime|prime video|disney|hbo|max\b|globoplay|deezer|apple|icloud|anthropic|claude|openai|chatgpt|canva|adobe|dropbox|starlink|vercel|github|notion|office|paramount|telecine|premiere|crunchyroll|linkedin|zoom|nordvpn|registrobr|dl\*|assinatura/i;
function subsList(){const by={},now=localToday(),cut=ym(-4);
  for(const t of history){if(t.type!=='expense'||!kindOk(t))continue;const m=String(t.occurred_on).slice(0,7);if(m<cut)continue;const cat=(typeof catLabel==='function'?catLabel(t):'')||'';if(!(SUBRE.test(t.description)||/assinatura/i.test(cat)))continue;
    const k=fixKey(t.description);if(k.length<4)continue;const o=by[k]||(by[k]={name:String(t.description).replace(/\s+/g,' ').trim().slice(0,32),rows:[]});o.rows.push(t)}
  const out=[];for(const o of Object.values(by)){const ms={};for(const t of o.rows){const m=String(t.occurred_on).slice(0,7);(ms[m]=ms[m]||[]).push(t)}const keys=Object.keys(ms).sort();
    if(keys.length<2&&!(keys.length===1&&keys[0]===now.slice(0,7)&&o.rows.length===1))continue;if(keys.some(k=>ms[k].length>2))continue;
    const sum=k=>ms[k].reduce((s,t)=>s+Number(t.amount),0),last=sum(keys[keys.length-1]),prev=keys.length>1?sum(keys[keys.length-2]):null,first=o.rows.reduce((m,t)=>String(t.occurred_on)<m?String(t.occurred_on):m,'9999');
    out.push({name:o.name,amt:last,prev,up:prev!=null&&last>prev*1.03+0.01,isNew:keys.length===1||first>addDays(now,-35),lastMonth:keys[keys.length-1]})}
  return out.filter(x=>x.lastMonth>=ym(-1)).sort((a,b)=>b.amt-a.amt)}
function subsHtml(){const L=subsList();if(!L.length)return '';const mo=L.reduce((s,x)=>s+x.amt,0);
  return `<article class="panel"><h3>Assinaturas</h3><p class="muted">Cobranças mensais de serviços: <b>${money(mo)}/mês</b> · <b>${money(mo*12)}/ano</b>.</p>
    ${L.map(x=>`<div class="tx-row"><div><strong>${esc(x.name)}</strong><small>${x.up?`<span style="color:#b3402a">▲ subiu de ${money(x.prev)}</span>`:x.isNew?'<span style="color:#c5a45b">nova</span>':'sem mudança'}</small></div><strong>${money(x.amt)}</strong></div>`).join('')}
    <p class="tiny muted">Identificadas pelo nome da cobrança e pela categoria Assinaturas. Se alguma não estiver na lista, ela ainda não apareceu em 2 meses seguidos.</p></article>`}
// Simulador "e se?"
let SIM={total:'',n:'10',kind:'parc'};
function simHtml(){return `<article class="panel"><h3>Simulador “e se?”</h3><p class="muted">Veja como uma compra parcelada ou um gasto fixo novo afetaria os próximos 12 meses.</p>
  <div class="form-grid"><label>Tipo<select id="simKind"><option value="parc"${SIM.kind==='parc'?' selected':''}>Compra parcelada (valor total)</option><option value="fixo"${SIM.kind==='fixo'?' selected':''}>Gasto fixo mensal (valor por mês)</option></select></label>
  <label>Valor (R$)<input id="simTotal" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(SIM.total)}" style="font-size:16px"></label>
  <label>Parcelas<input id="simN" type="number" min="1" max="60" value="${esc(SIM.n)}" style="font-size:16px"></label>
  <div class="span-2"><button class="primary" type="button" id="simGo">Simular</button></div></div><div id="simOut"></div></article>`}
function simRun(){const kind=$('simKind').value,total=Number($('simTotal').value),n=Math.max(1,Math.min(60,parseInt($('simN').value,10)||1));SIM={total:$('simTotal').value,n:String(n),kind};
  if(!(total>0))return toast('Informe o valor da simulação.');
  const ag=monthAgg(),cur=localToday().slice(0,7),ks=Object.keys(ag).filter(k=>k<cur).sort().slice(-3);if(!ks.length)return toast('Ainda não há meses fechados para comparar.');
  const inc=ks.reduce((s,k)=>s+ag[k].income,0)/ks.length,exp=ks.reduce((s,k)=>s+ag[k].expense-ag[k].extra,0)/ks.length,base=inc-exp,{items,cont}=debts(),now=items.reduce((s,x)=>s+x.amt,0);
  const per=kind==='parc'?total/n:total;let neg=0,minv=Infinity;
  const rows=[...Array(12)].map((_,i)=>{const k=i+1,still=items.filter(x=>x.left>=k).reduce((s,x)=>s+x.amt,0),relief=now-still,sim=(kind==='fixo'||k<=n)?per:0,without=base+relief,withSim=without-sim;if(withSim<0)neg++;minv=Math.min(minv,withSim);return{m:ym(k),without,sim,withSim}});
  const res=reserveHtml?investments.filter(i=>!['EQUITY','ETF'].includes(i.type)).reduce((s,i)=>s+Number(i.balance||0),0):0;
  $('simOut').innerHTML=`<p style="margin:10px 0"><b>${per.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}/mês</b> ${kind==='parc'?`durante ${n} meses`:'sem prazo'}. Média dos últimos meses: receita ${money(inc)}, despesa recorrente ${money(exp)} (sobra de ${money(base)}).</p>
    <p class="${neg?'negative':'positive'}" style="margin:6px 0"><b>${neg?`Em ${neg} dos próximos 12 meses a conta ficaria negativa (pior mês: ${money(minv)}).`:`A sobra mensal continua positiva (pior mês: ${money(minv)}).`}</b>${neg&&res>0?` A reserva de ${money(res)} cobriria ${money(res)} de déficit.`:''}</p>
    ${rows.map(r=>`<div class="tx-row"><div><strong>${MES(r.m+'-15')}</strong><small>sem a simulação: ${money(r.without)}</small></div><strong class="${r.withSim>=0?'positive':'negative'}">${money(r.withSim)}</strong></div>`).join('')}<p class="tiny muted">Estimativa baseada na média dos últimos meses e no fim das parcelas atuais. Não é uma previsão exata.</p>`}
document.addEventListener('click',e=>{if(e.target.closest('#simGo'))try{simRun()}catch(err){toast('Não foi possível simular: '+(err.message||err))}});
// Imposto de renda: despesas com saúde e educação do ano, com comprovantes anexados
const IRSAUDE=/consult|exame|saude|psicol|dent|hospital|fisio|fono|medic|terap|clinic|laborat|plano de saude/i,IREDU=/educa|escola|faculdade|curso|mensalidade|colegio|universid/i;
let IRYEAR=null;
function irItems(y){const out={saude:[],edu:[]};for(const t of history){if(t.type!=='expense'||!kindOk(t)||String(t.occurred_on).slice(0,4)!==String(y))continue;const c=(typeof catLabel==='function'?catLabel(t):'')||'';
    if(/farm/i.test(c))continue;if(IRSAUDE.test(c))out.saude.push(t);else if(IREDU.test(c))out.edu.push(t)}return out}
function irHtml(){const now=localToday(),yrs=[...new Set(history.map(t=>String(t.occurred_on).slice(0,4)))].sort().reverse();if(!yrs.length)return '';const y=IRYEAR&&yrs.includes(IRYEAR)?IRYEAR:yrs[0];IRYEAR=y;const it=irItems(y),sum=a=>a.reduce((s,t)=>s+Number(t.amount),0),att=a=>a.filter(t=>(txFiles[t.id]||[]).length).length;
  const blk=(t,a)=>`<h4 style="margin:12px 0 4px">${t}: ${money(sum(a))} <small class="muted">· ${a.length} lançamento(s), ${att(a)} com comprovante</small></h4>${a.slice(0,8).map(x=>`<div class="tx-row"><div><strong>${esc(x.description)}</strong><small>${formatDate(x.occurred_on)}${(txFiles[x.id]||[]).length?' · 📎 com comprovante':' · sem comprovante'}</small></div><strong>${money(x.amount)}</strong></div>`).join('')}${a.length>8?`<p class="tiny muted">…e mais ${a.length-8} na planilha.</p>`:''}`;
  return `<article class="panel"><h3>Imposto de renda</h3><p class="muted">Despesas de <b>saúde</b> e <b>educação</b> que costumam ser dedutíveis. <select id="irYear" style="font-size:16px">${yrs.map(v=>`<option${v===y?' selected':''}>${v}</option>`).join('')}</select></p>
  ${blk('Saúde',it.saude)}${blk('Educação',it.edu)}<div style="margin-top:10px"><button class="secondary compact" type="button" id="irCsv">Baixar planilha do ano</button></div>
  <p class="tiny muted">Apoio para organizar, não substitui o contador. Farmácia não entra (só vale com internação), e o comprovante precisa ter CPF ou CNPJ do prestador. Confira as regras do ano na Receita.</p></article>`}
document.addEventListener('change',e=>{if(e.target.id==='irYear'){IRYEAR=e.target.value;renderPlan()}});
document.addEventListener('click',e=>{if(!e.target.closest('#irCsv'))return;const it=irItems(IRYEAR),rows=[['Grupo','Data','Descrição','Valor','Comprovante']];
  for(const [g,a] of [['Saúde',it.saude],['Educação',it.edu]])for(const t of [...a].sort((x,y)=>String(x.occurred_on).localeCompare(String(y.occurred_on))))rows.push([g,t.occurred_on,t.description,String(Number(t.amount).toFixed(2)).replace('.',','),(txFiles[t.id]||[]).length?'Sim':'Não']);
  const csv='﻿'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='imposto-de-renda-'+IRYEAR+'.csv';document.body.appendChild(a);a.click();a.remove()});
// Abrir direto na tela indicada pelo aviso do celular
function goParam(){try{const g=new URLSearchParams(location.search).get('go');if(g&&$(g+'Page'))navigate(g)}catch(_){}}
try{navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',e=>{const g=e.data&&e.data.go;if(g&&$(g+'Page'))navigate(g)})}catch(_){}

// Tirar da previsão uma conta que não vai se repetir.
document.addEventListener('click',async e=>{const b=e.target.closest('[data-dis]');if(!b)return;e.preventDefault();const nm=b.dataset.nm||'esta conta';
  if(!confirm('Tirar "'+nm+'" das contas fixas previstas? Ela volta sozinha se a cobrança aparecer de novo.'))return;b.disabled=true;
  const r=await client.from('recurring_dismissals').upsert({family_id:family,rkey:b.dataset.dis,name:nm,created_by:session.user.id,created_at:new Date().toISOString()},{onConflict:'family_id,rkey'});
  if(r.error){toast('Não foi possível salvar: '+r.error.message);b.disabled=false;return}
  dismissed[b.dataset.dis]=new Date().toISOString();toast('Conta retirada da previsão.');renderExtras()});

// ===== v61: Evolução do ano (receitas x despesas por mês) =====
function renderEvolution(){try{const box=$('evolutionContent'),sel=$('evoYear');if(!box||!sel)return;
  const ag=monthAgg(),years=[...new Set(Object.keys(ag).map(k=>k.slice(0,4)).concat([localToday().slice(0,4)]))].sort().reverse();
  const cur=sel.value&&years.includes(sel.value)?sel.value:years[0];sel.innerHTML=years.map(y=>`<option value="${y}"${y===cur?' selected':''}>${y}</option>`).join('');
  const MN=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'],rows=MN.map((n,i)=>{const o=ag[cur+'-'+String(i+1).padStart(2,'0')];return{n,has:!!o,inc:o?o.income:0,exp:o?o.expense:0,extra:o?o.extra:0}});
  const has=rows.filter(r=>r.has),TI=has.reduce((s,r)=>s+r.inc,0),TE=has.reduce((s,r)=>s+r.exp,0);
  if(!has.length){box.innerHTML='<div class="panel empty-state">Ainda não há lançamentos em '+cur+'.</div>';return}
  const first=rows.findIndex(r=>r.has),last=rows.length-1-[...rows].reverse().findIndex(r=>r.has);
  // Gráfico de linhas: Entradas (azul) x Saídas (laranja), um ponto por mês.
  const FM=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const W=640,H=330,L=78,R=14,T=40,B=78,pw=W-L-R,ph=H-T-B,max=Math.max(1,...rows.map(r=>Math.max(r.inc,r.exp)));
  const step=(()=>{const raw=max/5,p=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/p;return(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p})(),top=Math.ceil(max/step)*step,n=Math.round(top/step);
  const px=i=>L+pw*(i+0.5)/12,py=v=>T+ph-(v/top)*ph,brl=v=>'R$ '+v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  let g='';for(let k=0;k<=n;k++){const v=step*k;g+=`<line x1="${L}" x2="${W-R}" y1="${py(v)}" y2="${py(v)}" stroke="#e4dfd2" stroke-width="1"/><text x="${L-8}" y="${py(v)+4}" text-anchor="end" font-size="11" fill="#6b675c">${brl(v)}</text>`}
  rows.forEach((r,i)=>{g+=`<text transform="translate(${px(i)+4},${T+ph+14}) rotate(-35)" text-anchor="end" font-size="11" fill="#6b675c">${FM[i]}</text>`});
  const line=(key,col)=>{let d='',pen=false,dots='';rows.forEach((r,i)=>{if(!r.has){pen=false;return}d+=(pen?'L':'M')+px(i).toFixed(1)+' '+py(r[key]).toFixed(1)+' ';pen=true;dots+=`<circle cx="${px(i).toFixed(1)}" cy="${py(r[key]).toFixed(1)}" r="3.5" fill="${col}"><title>${FM[i]}: ${brl(r[key])}</title></circle>`});return `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>${dots}`};
  g+=line('inc','#3b64c4')+line('exp','#e8742a');
  g+=`<text x="${W/2}" y="22" text-anchor="middle" font-size="15" fill="#3a372f">Entradas x Saídas · ${cur}</text><g transform="translate(${W/2-70},${H-14})"><line x1="0" x2="22" y1="-4" y2="-4" stroke="#3b64c4" stroke-width="2.5"/><text x="28" y="0" font-size="11.5" fill="#3a372f">Entradas</text><line x1="92" x2="114" y1="-4" y2="-4" stroke="#e8742a" stroke-width="2.5"/><text x="120" y="0" font-size="11.5" fill="#3a372f">Saídas</text></g>`;
  box.innerHTML=`<div class="panel"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Entradas e saídas por mês em ${cur}" style="display:block">${g}</svg></div>
    <div class="panel" style="margin-top:12px"><div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:space-between"><div><small class="muted">Entradas no ano</small><br><strong>${money(TI)}</strong></div><div><small class="muted">Saídas no ano</small><br><strong>${money(TE)}</strong></div><div><small class="muted">Resultado</small><br><strong class="${TI-TE>=0?'positive':'negative'}">${money(TI-TE)}</strong></div></div>
    <p class="tiny muted">Meses de ${MN[first]} a ${MN[last]} (meses sem lançamentos não aparecem). Não conta transferências, aplicações, pagamento de fatura nem gastos marcados como investimento.</p></div>
    <div class="panel" style="margin-top:12px">${has.map(r=>`<div class="tx-row"><div><strong>${r.n}</strong><small>entradas ${money(r.inc)} · saídas ${money(r.exp)}${r.extra?' · extraordinárias '+money(r.extra):''}</small></div><strong class="${r.inc-r.exp>=0?'positive':'negative'}">${r.inc-r.exp>=0?'+':'−'} ${money(Math.abs(r.inc-r.exp))}</strong></div>`).join('')}</div>`}catch(e){console.warn('evo',e)}}
document.addEventListener('change',e=>{if(e.target&&e.target.id==='evoYear')renderEvolution()});

// ===== v65: leitura de notas por foto =====
(function(){
  const PAY={credito:'Cartão de crédito',debito:'Débito',pix:'Pix',dinheiro:'Dinheiro',voucher:'Vale-alimentação / voucher',outro:'Outro'};
  let rc=null;
  window._rcShrink=file=>shrink(file);
  function shrink(file){return new Promise((res,rej)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{const m=1600,s=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);res(c.toDataURL('image/jpeg',0.85).split(',')[1])};img.onerror=()=>rej(new Error('Não consegui abrir a foto.'));img.src=url})}
  function dlg(){let d=document.getElementById('receiptDialog');if(!d){d=document.createElement('dialog');d.id='receiptDialog';d.className='modal';document.body.appendChild(d)}return d}
  const mon=v=>money(Number(v)||0);
  function show(){const d=dlg(),r=rc,accs=accounts.filter(a=>a.account_type==='credit_card'||a.account_type==='bank_account');
    const guess=categories.find(c=>c.kind==='expense'&&/mercado|supermerc|aliment/i.test(c.name));
    const keepFor=cid=>{const n=String((categories.find(c=>c.id===cid)||{}).name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();if(/consulta|exame|saude|plano de saude|psic/.test(n))return 999;if(/^supermercado|combustivel|alimentacao|farmacia|padaria|restaurante|pedagio/.test(n))return 0;return 6};const keepM=keepFor(guess?.id);
    d.innerHTML=`<form method="dialog" id="rcForm"><div class="rc-head modal-head" style="margin-bottom:8px"><div><p class="eyebrow">NOTA FISCAL</p><h2 style="font-size:20px">Conferir leitura</h2></div><button type="button" class="close" id="rcClose" aria-label="Fechar">×</button></div>
      <div class="rc-body">
      <label>Loja<input id="rcStore" value="${esc(r.store||'')}"></label>
      <div class="rc-grid"><label>Data<input id="rcDate" type="date" value="${esc(r.date||localToday())}"></label><label>Valor pago (R$)<input id="rcTotal" type="number" step="0.01" value="${r.total??''}"></label>
      <label>Pagamento<select id="rcPay">${Object.entries(PAY).map(([k,v])=>`<option value="${k}"${r.payment===k?' selected':''}>${v}</option>`).join('')}</select></label><label>Conta/cartão<select id="rcAcc"><option value="">Não sei / outra</option>${accs.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></label></div>
      <label>Categoria<select id="rcCat">${catOptions('expense',guess?.id)}</select></label>
      <p class="tiny ${r.matches?'positive':'negative'}" style="margin:6px 0">${r.matches?'✓ A soma dos itens ('+mon(r.items_sum)+') confere com o valor pago.':'⚠ A soma dos itens ('+mon(r.items_sum)+') não confere com o valor pago. Confira os itens ou o total.'}</p>
      ${r.items.length?'':'<p class="tiny negative">Não apareceram itens. Se a foto pegou só o rodapé (QR code), toque em “Outra foto da mesma nota” e fotografe a parte de cima, com a lista de produtos.</p>'}
      <div class="rc-items">${r.items.map(i=>`<div class="tx-row"><div><strong style="font-size:13px">${esc(i.description)}</strong><small>${i.quantity??''} ${esc(i.unit||'')} × ${i.unit_price!=null?mon(i.unit_price):'?'}${i.discount?' · desconto '+mon(i.discount):''}</small></div><strong>${mon(i.total)}</strong></div>`).join('')||'<div class="empty-state">Nenhum item lido.</div>'}</div>
      <label>Guardar a foto da nota por<select id="rcKeep"><option value="0"${keepM===0?' selected':''}>Não guardar a foto (os itens ficam no app)</option><option value="6"${keepM===6?' selected':''}>6 meses (compras comuns)</option><option value="12"${keepM===12?' selected':''}>12 meses (garantia)</option><option value="18"${keepM===18?' selected':''}>18 meses (eletrônicos e móveis)</option><option value="999"${keepM===999?' selected':''}>Sem prazo</option></select></label><p class="tiny muted" id="rcHint"></p></div>
      <div class="rc-foot"><button class="primary" type="button" id="rcSave">Salvar lançamento</button><button class="secondary" type="button" id="rcMore">＋ Outra foto</button><button class="secondary" type="button" id="rcCancel">Cancelar</button></div></form>`;
    const hint=()=>{const p=d.querySelector('#rcPay').value;d.querySelector('#rcHint').textContent=['credito','debito','pix'].includes(p)?'Fica como "aguardando banco" e se junta sozinho quando o banco enviar a compra (mesmo valor, até 5 dias de diferença).':'Esta forma de pagamento não passa pelo banco sincronizado: o lançamento fica confirmado pela própria nota.'};
    d.querySelector('#rcPay').onchange=hint;hint();
    const close=()=>d.close();d.querySelector('#rcClose').onclick=close;d.querySelector('#rcCancel').onclick=close;
    {const ks=d.querySelector('#rcKeep'),cs=d.querySelector('#rcCat');let touched=false;ks.addEventListener('change',()=>{touched=true});cs.addEventListener('change',()=>{if(!touched){ks.value=String(keepFor(cs.value))}})}
    d.querySelector('#rcSave').onclick=async()=>{const b=d.querySelector('#rcSave');b.disabled=true;try{await save(d)}catch(e){toast('Não foi possível salvar: '+(e.message||e));b.disabled=false}};
    d.showModal()}
  async function save(d){const total=Number(d.querySelector('#rcTotal').value),store=d.querySelector('#rcStore').value.trim()||'Compra',date=d.querySelector('#rcDate').value||localToday(),pay=d.querySelector('#rcPay').value,acc=d.querySelector('#rcAcc').value||null,cat=d.querySelector('#rcCat').value;
    if(!(total>0))throw new Error('Informe o valor pago.');
    const category=categories.find(c=>c.id===cat),waits=['credito','debito','pix'].includes(pay);
    const rec=await client.from('shop_receipts').insert({family_id:family,store,receipt_date:date,total,discount:rc.discount_total||0,payment:pay,access_key:rc.access_key||null,created_by:session.user.id}).select('id').single();if(rec.error)throw rec.error;
    try{const km=parseInt(d.querySelector('#rcKeep')?.value||'0');if(km>0&&rcImgs.length){const ph=await uploadReceiptPhotos(rec.data.id,rcImgs);await client.from('shop_receipts').update({photo_paths:ph,photo_expires_on:km>=999?null:addMonthsISO(date,km)}).eq('id',rec.data.id)}}catch(e){toast('A nota foi salva, mas a foto não: '+(e.message||e))}
    try{const keys=new Set();const al2={};((await client.from('product_aliases').select('alias_key,target_key')).data||[]).forEach(x=>al2[x.alias_key]=x.target_key);for(const i of rc.items){const si=sizeInfo(i.description,i.unit),k0=si.key+(si.base?'|'+si.base:'');keys.add(al2[k0]||k0)}const sl2=(await client.from('shopping_list').select('id,product_key')).data||[];const ids=sl2.filter(x=>x.product_key&&keys.has(x.product_key)).map(x=>x.id);if(ids.length)await client.from('shopping_list').delete().in('id',ids)}catch(_){}
    if(rc.items.length){const ri=await client.from('shop_receipt_items').insert(rc.items.map(i=>({receipt_id:rec.data.id,family_id:family,code:i.code,description:i.description,quantity:i.quantity,unit:i.unit,unit_price:i.unit_price,discount:i.discount||0,total:i.total,receipt_date:date,store})));if(ri.error)throw ri.error}
    const tx=await client.from('transactions').insert({family_id:family,type:'expense',amount:total,description:'NF '+store,category_id:(cat&&cat!=='__new__')?cat:null,occurred_on:date,member_user_id:session.user.id,account_id:acc,cost_behavior:category?.cost_behavior||'variable',source:'receipt_ai',movement_kind:'normal',payment_method:({credito:'cartao_credito',debito:'cartao_debito',pix:'pix',dinheiro:'dinheiro',voucher:'voucher'})[pay]||'outro',receipt_id:rec.data.id,awaiting_bank:waits,created_by:session.user.id}).select('id').single();if(tx.error)throw tx.error;
    let linked=false;if(waits){const l=await client.rpc('link_receipt_tx',{p_tx:tx.data.id});linked=!l.error&&l.data===true}
    d.close();await loadAll();toast(linked?'Nota lançada e já ligada à compra do banco.':waits?'Nota lançada. Aguardando o banco enviar a compra.':'Nota lançada.')}
  // Tenta ler o QR code / código de barras da foto (Chrome do Android) para pegar a chave de acesso de 44 dígitos.
  async function scanKey(file){try{if(!('BarcodeDetector'in window))return null;const bmp=await createImageBitmap(file);const det=new BarcodeDetector({formats:['qr_code','code_128','itf']});const r=await det.detect(bmp);for(const b of r){const m=String(b.rawValue||'').match(/\d{44}/)||String(b.rawValue||'').replace(/\D/g,'').match(/\d{44}/);if(m)return m[0]}}catch(_){}return null}
  let rcImgs=[],rcKey=null;
  async function run(){toast('Lendo a nota… pode levar uns segundos.');
    const{data,error}=await client.functions.invoke('read-receipt',{body:{images:rcImgs.map(d=>({data:d,media_type:'image/jpeg'}))}});
    if(error){let msg=error.message;try{const j=await error.context.json();msg=j.error||msg}catch(_){}throw new Error(msg)}
    if(data&&data.error)throw new Error(data.error);if(rcKey&&!data.access_key)data.access_key=rcKey;rc=data;show()}
  async function handle(f,more){try{const [image,k]=await Promise.all([shrink(f),scanKey(f)]);if(more&&rcImgs.length){rcImgs.push(image)}else{rcImgs=[image];rcKey=null}if(k)rcKey=k;await run()}catch(err){toast('Não consegui ler a nota: '+(err.message||err))}}
  function pick(id,camera){let inp=document.getElementById(id);if(!inp){inp=document.createElement('input');inp.type='file';inp.id=id;inp.accept='image/*';if(camera)inp.setAttribute('capture','environment');inp.hidden=true;document.body.appendChild(inp);inp.onchange=()=>{const f=inp.files&&inp.files[0];inp.value='';const more=window.__rcMore===true;window.__rcMore=false;if(f)handle(f,more)}}inp.click()}
  document.addEventListener('click',e=>{if(e.target.closest('#rcMore')){window.__rcMore=true;const d=document.getElementById('receiptDialog');if(d&&d.open)d.close();pick('rcFileCam',true)}else if(e.target.closest('#readReceiptBtn'))pick('rcFileCam',true);else if(e.target.closest('#readReceiptGal'))pick('rcFileGal',false)});
})();

/* Preços e notas: produtos, altas, lojas, grupos de itens, lista de compras, promoções, cesta e reposição */
const GROUPS={'Combustível':/GASOLINA|ETANOL|ALCOOL COMB|DIESEL|GNV|COMBUSTIVEL/,'Farmácia e saúde':/DIPIRONA|PARACETAMOL|IBUPROFENO|AMOXICILINA|VITAMINA|XAROPE|COMPRIMIDO|CAPSULA|POMADA|ANTIBIOTICO|REMEDIO|MEDICAMENTO|GENERICO|\bMG\b|CURATIVO|TERMOMETRO|PROTETOR SOLAR/,'Roupas e calçados':/CAMISA|CAMISETA|CALCA|BERMUDA|VESTIDO|\bSAIA\b|BLUSA|JAQUETA|\bMEIAS?\b|CUECA|CALCINHA|SUTIA|TENIS|SANDALIA|CHINELO|SAPATO|\bBOTAS?\b|\bBONE\b|SHORT|PIJAMA|UNIFORME/,'Móveis e casa':/SOFA|MESA|CADEIRA|ARMARIO|GUARDA ROUPA|\bCAMA\b|COLCHAO|ESTANTE|COZINHA|PANELA|TALHER|PRATO|COPO|TOALHA|LENCOL|CORTINA|TAPETE|TRAVESSEIRO|LUMINARIA|UTENSILIO/,'Eletrônicos':/CELULAR|SMARTPHONE|NOTEBOOK|TABLET|TV |TELEVISAO|FONE|CARREGADOR|CABO USB|MOUSE|TECLADO|MONITOR|CAIXA DE SOM|ROTEADOR|SMARTWATCH|PILHA|BATERIA|LAMPADA LED|CAMERA|ELETRO/,'Automotivo':/OLEO MOTOR|PNEU|FILTRO|PASTILHA|BATERIA AUTOMOTIVA|ADITIVO|LAVAGEM|ESTACIONAMENTO|PALHETA/,'Escola e papelaria':/CADERNO|CANETA|LAPIS|MOCHILA|LIVRO|BORRACHA|APONTADOR|PAPEL A4|COLA BRANCA|COLA BASTAO|COLA ESCOLAR|TESOURA|ESTOJO|MARCA TEXTO|PASTA ESCOLAR/,'Pets':/RACAO|PETISCO|AREIA SANITARIA|COLEIRA|ANTIPULGAS|PET /,'Bebidas':/REFRI|COCA|GUARANA|SUCO|AGUA|CERVEJA|VINHO|ENERGETICO|CHA |CAFE|LEITE DE COCO|ISOTON/,'Carnes e ovos':/CARNE|FRANGO|BOVIN|SUIN|LINGUICA|SALSICHA|PEIXE|TILAPIA|OVOS?\b|BACON|PRESUNTO|MORTADELA|COSTELA|PICANHA|ACEM|PATINHO|COXA|PEITO/,'Hortifruti':/BANANA|MACA|LARANJA|LIMAO|TOMATE|CEBOLA|ALHO|BATATA|CENOURA|ALFACE|MAMAO|MELAO|MELANCIA|ABACAXI|UVA|MANGA|ABOBORA|PEPINO|FRUTA|VERDURA|LEGUME|HORTI/,'Laticínios':/LEITE|QUEIJO|IOGURTE|MANTEIGA|REQUEIJAO|CREME DE LEITE|MARGARINA|NATA|COALHADA/,'Mercearia':/ARROZ|FEIJAO|MACARRAO|FARINHA|ACUCAR|SAL |OLEO|AZEITE|MOLHO|EXTRATO|MILHO|ERVILHA|FUBA|AVEIA|CEREAL|PAO|BOLO|TORRADA|BISCOITO MAIZENA|TEMPERO|VINAGRE/,'Guloseimas e supérfluos':/CHOCOLATE|BOMBOM|BALA|SORVETE|BISCOITO|BOLACHA|SALGADINHO|CHIPS|DOCE|PIRULITO|CHICLETE|RECHEADO|WAFER|SNACK|PACOCA|GOMA/,'Limpeza':/DETERGENTE|SABAO|AMACIANTE|DESINFETANTE|AGUA SANITARIA|ALVEJANTE|ESPONJA|LIMPA|LIMPADOR|MULTIUSO|SACO DE LIXO|LIXO|PANO|VASSOURA/,'Higiene e beleza':/SHAMPOO|CONDICIONADOR|SABONETE|CREME DENTAL|ESCOVA|DESODORANTE|PAPEL HIGIENICO|ABSORVENTE|FRALDA|COTONETE|FIO DENTAL|ENXAGUANTE|PERFUME|HIDRATANTE|LENCO/};
const groupOf=(desc,ov)=>{if(ov)return ov;const s=String(desc||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase()+' ';for(const[g,re]of Object.entries(GROUPS))if(re.test(s))return g;return 'Outros'};
const PRICE_NORM=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9., ]/g,' ').replace(/\s+/g,' ').trim();
function sizeInfo(desc,unit){const u=String(unit||'').toUpperCase(),m=PRICE_NORM(desc).match(/(\d+(?:[.,]\d+)?)\s*(KG|GR|G|LT|L|ML)\b/);let base=null,amt=1,clean=PRICE_NORM(desc);if(m){const v=parseFloat(m[1].replace(',','.'));const k=m[2];if(v>0){if(k==='KG'){base='kg';amt=v}else if(k==='G'||k==='GR'){base='kg';amt=v/1000}else if(k==='L'||k==='LT'){base='L';amt=v}else{base='L';amt=v/1000}clean=clean.replace(m[0],' ')}}if(!base&&(u==='KG'))base='kg';if(!base&&(u==='L'||u==='LT'))base='L';return{base,amt,key:clean.replace(/[.,]/g,' ').replace(/\b(UN|UND|PCT|CX)\b/g,' ').replace(/\s+/g,' ').trim()}}
async function renderPrices(){const box=$('pricesContent');if(!box)return;const sy=window.scrollY;if(!box.children.length)box.innerHTML='<div class="panel empty-state">Carregando notas…</div>';
  try{const[ri,rr,rt,ra,rg,rs,rb,rf]=await Promise.all([client.from('shop_receipt_items').select('id,receipt_id,description,quantity,unit,unit_price,total,receipt_date,store').order('receipt_date',{ascending:true}).limit(3000),client.from('shop_receipts').select('id,store,receipt_date,total,photo_paths,photo_expires_on').limit(1000),client.from('transactions').select('receipt_id,category_id,amount').not('receipt_id','is',null).limit(1000),client.from('product_aliases').select('alias_key,target_key,target_name'),client.from('item_groups').select('product_key,grp'),client.from('shopping_list').select('id,product_key,name,qty').order('created_at'),client.from('item_budgets').select('grp,amount'),client.from('product_flags').select('product_key,flag,until')]);
  if(ri.error)throw ri.error;const itemsAll=ri.data||[],recs=rr.data||[],txs=rt.data||[],al={};const tripSet=new Set(txs.filter(t=>/^viagem/i.test((categories.find(c=>c.id===t.category_id)||{}).name||'')).map(t=>t.receipt_id));const items=itemsAll.filter(i=>!tripSet.has(i.receipt_id));(ra.data||[]).forEach(x=>al[x.alias_key]={k:x.target_key,n:x.target_name});const ov={};(rg.data||[]).forEach(x=>ov[x.product_key]=x.grp);const flags={};(rf.data||[]).forEach(x=>{if(x.flag==='nao_preciso'&&x.until&&x.until<localToday())return;(flags[x.product_key]||(flags[x.product_key]={}))[x.flag]=1});const sl=rs.data||[],lims={};(rb.data||[]).forEach(x=>lims[x.grp]=Number(x.amount));
  const sn=s=>PRICE_NORM(s)||'SEM LOJA',fmt=d=>d?String(d).slice(8,10)+'/'+String(d).slice(5,7)+'/'+String(d).slice(0,4):'';
  const prod={};for(const i of items){const q=Number(i.quantity)||0,t=Number(i.total);const pk=q>0&&isFinite(t)&&t>0?t/q:(Number(i.unit_price)||null);if(!pk)continue;const si=sizeInfo(i.description,i.unit);if(!si.key)continue;const key0=si.key+(si.base?'|'+si.base:'');const a=al[key0],key=a?a.k:key0;const p=prod[key]||(prod[key]={key,name:a?.n||i.description,base:si.base,buys:[],merged:[]});if(a&&!p.merged.some(m=>m.k===key0))p.merged.push({k:key0,n:i.description});p.buys.push({d:i.receipt_date,store:sn(i.store),sname:i.store||'Sem loja',pk,b:si.base?pk/si.amt:pk,t:t||0})}
  const P=Object.values(prod);
  if(!recs.length){box.innerHTML='<div class="panel empty-state">Ainda não há notas lidas. Use “📷 Ler nota” em Lançamentos. Depois de algumas notas, esta aba mostra preços, altas e onde comprar mais barato.</div>';return}
  const sfx=p=>p.base?'/'+p.base:'',up=[],cmp=[],promo=[],due=[],cheap={};
  const today0=new Date(localToday()+'T12:00:00');
  for(const p of P){const by={};p.buys.forEach(b=>(by[b.store]||(by[b.store]=[])).push(b));
    for(const l of Object.values(by)){if(l.length>=2){const a=l[l.length-2],b=l[l.length-1],ch=(b.b-a.b)/a.b;if(ch>=0.05)up.push({name:p.name,store:b.sname,from:a.b,to:b.b,ch,d:b.d,s:sfx(p)})}}
    const last=Object.values(by).map(l=>l[l.length-1]).sort((x,y)=>x.b-y.b);cheap[p.key]=last[0];
    if(last.length>=2){const lo=last[0],hi=last[last.length-1];if(hi.b>lo.b*1.03)cmp.push({name:p.name,lo,hi,save:(hi.b-lo.b)/hi.b,s:sfx(p)})}
    if(p.buys.length>=3){const lb=p.buys[p.buys.length-1],prev=p.buys.slice(0,-1),avg=prev.reduce((s,x)=>s+x.b,0)/prev.length;if(lb.b<=avg*0.9)promo.push({name:p.name,store:lb.sname,p:lb.b,avg,d:lb.d,s:sfx(p)});
      const ds=p.buys.map(x=>new Date(x.d+'T12:00:00').getTime()).filter(x=>x).sort((a,b)=>a-b),gaps=[];for(let i=1;i<ds.length;i++){const g=(ds[i]-ds[i-1])/864e5;if(g>=1)gaps.push(g)}
      if(gaps.length>=2){gaps.sort((a,b)=>a-b);const med=gaps[Math.floor(gaps.length/2)],left=Math.round(med-(today0-ds[ds.length-1])/864e5);if(left<=7)due.push({name:p.name,left,med:Math.round(med)})}}}
  const sug=[];const inList=new Set(sl.map(x=>x.product_key));
  for(const p of P){if(inList.has(p.key))continue;const f=flags[p.key]||{};if(f.nao_preciso)continue;const ds=p.buys.map(x=>new Date(x.d+'T12:00:00').getTime()).filter(x=>x).sort((x,y)=>x-y),gaps=[];for(let i=1;i<ds.length;i++){const g=(ds[i]-ds[i-1])/864e5;if(g>=2)gaps.push(g)}
    const marked=f.recorrente||f.remedio;let med=null,stable=false;if(gaps.length>=2){const s=gaps.slice().sort((x,y)=>x-y);med=s[Math.floor(s.length/2)];const mean=gaps.reduce((u,v)=>u+v,0)/gaps.length,sd=Math.sqrt(gaps.reduce((u,v)=>u+(v-mean)**2,0)/gaps.length);stable=sd/mean<=0.35}
    if(!marked&&!(p.buys.length>=3&&stable))continue;if(med==null)med=30;const since=Math.round((today0-ds[ds.length-1])/864e5),lead=f.remedio?5:3,left=Math.round(med-since);
    if(left>lead+4)continue;sug.push({p,med:Math.round(med),since,left,rem:!!f.remedio,c:cheap[p.key]})}
  sug.sort((a,b)=>(b.rem-a.rem)||(a.left-b.left));
  up.sort((x,y)=>y.ch-x.ch);cmp.sort((x,y)=>y.save-x.save);promo.sort((a,b)=>(a.p/a.avg)-(b.p/b.avg));due.sort((a,b)=>a.left-b.left);
  // cesta: preço médio do produto por mês; variação do primeiro ao último mês onde há 2+ meses
  let lr=0,nb=0,m0='',m1='';for(const p of P){const mm={};p.buys.forEach(b=>{const k=String(b.d).slice(0,7);(mm[k]||(mm[k]=[])).push(b.b)});const ks=Object.keys(mm).sort();if(ks.length>=2){const f=mm[ks[0]].reduce((s,x)=>s+x,0)/mm[ks[0]].length,l=mm[ks[ks.length-1]].reduce((s,x)=>s+x,0)/mm[ks[ks.length-1]].length;lr+=Math.log(l/f);nb++;if(!m0||ks[0]<m0)m0=ks[0];if(ks[ks.length-1]>m1)m1=ks[ks.length-1]}}
  const basket=nb>=3?(Math.exp(lr/nb)-1)*100:null;
  const recsAn=recs.filter(r=>!tripSet.has(r.id)),spent=recsAn.reduce((s,r)=>s+(Number(r.total)||0),0),byStore={};recsAn.forEach(r=>{const k=r.store||'Sem loja',o=byStore[k]||(byStore[k]={n:0,t:0});o.n++;o.t+=Number(r.total)||0});
  const catName=id=>(categories.find(c=>c.id===id)||{}).name||'Sem categoria',byCat={};txs.forEach(t=>{const k=catName(t.category_id);byCat[k]=(byCat[k]||0)+(Number(t.amount)||0)});
  const byGrp={};for(const p of P){const g=groupOf(p.name,ov[p.key]);byGrp[g]=(byGrp[g]||0)+p.buys.reduce((s,b)=>s+b.t,0)}
  const win={};cmp.forEach(c=>{win[c.lo.sname]=(win[c.lo.sname]||0)+1});const best=Object.entries(win).sort((a,b)=>b[1]-a[1])[0];
  const bars=o=>{const e=Object.entries(o).sort((a,b)=>(b[1].t??b[1])-(a[1].t??a[1]));const mx=Math.max(...e.map(x=>x[1].t??x[1]))||1;return e.map(([k,v])=>{const t=v.t??v;return`<div class="bar-row"><span>${esc(k)}</span><div class="bar-track"><div class="bar-fill" style="width:${t/mx*100}%"></div></div><strong>${money(t)}</strong></div>`}).join('')};
  const row=(l,r,rs='')=>`<div class="tx-row"><div>${l}</div><div style="text-align:right">${r}</div></div>`;
  // lista de compras
  const slEst=sl.map(x=>{const c=cheap[x.product_key];return{...x,c,est:c?c.pk*x.qty:null}}),slTot=slEst.reduce((s,x)=>s+(x.est||0),0),slStore={};slEst.forEach(x=>{if(x.c){const o=slStore[x.c.sname]||(slStore[x.c.sname]={n:0,t:0});o.n++;o.t+=x.est}});
  const slRow=x=>row(`<strong>${esc(x.name)} ×${x.qty}</strong><small>${x.c?money(x.c.pk)+' cada':'sem preço ainda'}</small>`,`<strong>${x.est!=null?money(x.est):'—'}</strong><small><button class="text-button" data-sldel="${x.id}">remover</button></small>`);
  const grp={};slEst.forEach(x=>{const k=x.c?x.c.sname:'Sem preço ainda';(grp[k]||(grp[k]=[])).push(x)});
  const sugHtml=sug.length?`<h4 style="margin:14px 0 4px">Sugestões para esta semana</h4><p class="tiny muted">Baseadas no seu ritmo de compra. Só entram na lista se você tocar em adicionar.</p>${sug.slice(0,12).map(s=>row(`<strong>${s.rem?'💊 ':''}${esc(s.p.name)}</strong><small>costuma comprar a cada ~${s.med} dias · última há ${s.since} dias${s.c?' · mais barato: '+esc(s.c.sname)+' ('+money(s.c.pk)+')':''}</small><small>${s.left<=0?'<b class="negative">já passou da hora</b>':'deve acabar em ~'+s.left+' dia(s)'}</small>`,`<button class="secondary compact" data-sugadd="${esc(s.p.key)}" data-n="${esc(s.p.name)}" type="button">＋ adicionar</button><small><button class="text-button" data-sugno="${esc(s.p.key)}" style="font-size:11px">não preciso</button></small>`)).join('')}`:'';
  const slHtml=`<article class="panel"><h3>🛒 Lista de compras</h3><p class="tiny muted">Escolha um produto já comprado: o app mostra a loja mais barata e o valor estimado.</p><div class="button-row"><input id="slName" list="slOpts" placeholder="Produto" style="flex:2"><input id="slQty" type="number" min="1" value="1" style="flex:0 0 70px"><button class="primary" id="slAdd" type="button">Adicionar</button></div><datalist id="slOpts">${P.map(p=>`<option value="${esc(p.name)}"></option>`).join('')}</datalist>${Object.entries(grp).map(([s,l])=>`<h4 style="margin:14px 0 2px">${esc(s)} <span class="muted" style="font-weight:400">· ${l.length} item(ns) · ${money(l.reduce((u,x)=>u+(x.est||0),0))}</span></h4>${l.map(slRow).join('')}`).join('')}${sl.length?`<p><strong>Total estimado: ${money(slTot)}</strong></p>`:''}${sugHtml}</article>`;
  const curM=localToday().slice(0,7),spG={};for(const p of P){const g=groupOf(p.name,ov[p.key]);for(const b of p.buys)if(String(b.d).slice(0,7)===curM)spG[g]=(spG[g]||0)+b.t}
  const gAll=[...Object.keys(GROUPS),'Outros'];
  const prevM=(()=>{const d=new Date(curM+'-15T12:00:00');d.setMonth(d.getMonth()-1);return d.toISOString().slice(0,7)})(),spP={};for(const p of P){const g=groupOf(p.name,ov[p.key]);for(const b of p.buys)if(String(b.d).slice(0,7)===prevM)spP[g]=(spP[g]||0)+b.t}
  const gm=gAll.filter(g=>(spG[g]||0)>0||(spP[g]||0)>0).sort((x,y)=>(spG[y]||0)-(spG[x]||0)),mxg=Math.max(...gm.map(g=>Math.max(spG[g]||0,spP[g]||0)),1);
  const limHtml=`<article class="panel"><h3>Gasto do mês por tipo de item</h3><p class="tiny muted">Do que veio das notas lidas, comparando este mês com o anterior.</p>${gm.length?gm.map(g=>{const u=spG[g]||0,p0=spP[g]||0;return`<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>${esc(g)}</span><strong>${money(u)}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${u/mxg*100}%"></div></div><small class="muted">mês anterior: ${money(p0)}${p0>0&&u>0?' ('+(u>=p0?'+':'')+Math.round((u-p0)/p0*100)+'%)':''}</small></div>`}).join(''):'<p class="empty-state">Ainda sem compras com nota neste mês.</p>'}</article>`;
  const itemsBy={};itemsAll.forEach(i=>(itemsBy[i.receipt_id]||(itemsBy[i.receipt_id]=[])).push(i));
  const recHtml=`<article class="panel"><h3>🧾 Notas lidas</h3><p class="tiny muted">Toque numa nota para ver, corrigir ou excluir. Excluir a nota também remove o lançamento ligado a ela.</p>${recs.some(r=>(r.photo_paths||[]).length&&!r.photo_expires_on)?'<button class="secondary" id="autoKeep" type="button" style="margin-bottom:8px">⏳ Aplicar prazo padrão (6 meses) às fotos sem prazo</button>':''}${recs.slice().sort((a,b)=>String(b.receipt_date).localeCompare(String(a.receipt_date))).map(r=>{const op=window._openRec===r.id;return`<div class="tx-row" style="flex-wrap:wrap"><div data-rec="${r.id}" style="cursor:pointer;flex:1"><strong>${esc(r.store||'Sem loja')}${tripSet.has(r.id)?' ✈':''}</strong><small>${fmt(r.receipt_date)} · ${(itemsBy[r.id]||[]).length} item(ns)${tripSet.has(r.id)?' · viagem (fora das comparações)':''} ${op?'▲':'▼'}</small></div><div style="text-align:right"><strong>${money(r.total)}</strong></div>${op?`<div style="width:100%;margin-top:8px">${(itemsBy[r.id]||[]).map(i=>`<div class="tx-row"><div><strong style="font-size:12px">${esc(i.description)}</strong><small>${i.quantity??''} ${esc(i.unit||'')}</small></div><div style="text-align:right"><strong>${money(i.total)}</strong><small><button class="text-button" data-iedit="${i.id}" data-d="${esc(i.description)}" data-q="${i.quantity??''}" data-t="${i.total??''}" style="font-size:11px">editar</button> <button class="text-button" data-idel="${i.id}" style="font-size:11px">excluir</button></small></div></div>`).join('')}<div class="button-row" style="margin-top:8px">${(r.photo_paths||[]).length?`<button class="secondary" data-rphoto="${r.id}" type="button">📎 Ver foto (${r.photo_paths.length})</button><button class="secondary" data-rkeep="${r.id}" type="button">⏳ ${r.photo_expires_on?'até '+fmt(r.photo_expires_on):'sem prazo'}</button>`:''}<button class="secondary" data-rattach="${r.id}" type="button">📷 Anexar foto</button><button class="secondary" data-redit="${r.id}" data-s="${esc(r.store||'')}" data-t="${r.total??''}" type="button">Corrigir loja/valor</button><button class="secondary" data-rdel="${r.id}" type="button">Excluir nota</button></div></div>`:''}</div>`}).join('')}</article>`;
  box.innerHTML=`${tripSet.size?`<p class="tiny muted" style="margin:0 0 8px">✈ ${tripSet.size} nota(s) da categoria Viagem ficam de fora das comparações de preço e das sugestões de loja.</p>`:''}<div class="metric-grid"><div class="metric"><span>Notas lidas</span><strong>${recs.length}</strong><small>${items.length} produtos</small></div><div class="metric"><span>Total em notas</span><strong>${money(spent)}</strong></div><div class="metric"><span>Inflação da sua cesta</span><strong>${basket==null?'—':(basket>=0?'+':'')+basket.toFixed(1)+'%'}</strong><small>${basket==null?'precisa de 3+ produtos em 2 meses':m0+' → '+m1}</small></div><div class="metric highlight"><span>Onde comprar</span><strong style="font-size:17px">${best?esc(best[0]):'—'}</strong><small>${best?'mais barata em '+best[1]+' produtos':'precisa de mais notas'}</small></div></div>
  ${slHtml}
  <article class="panel"><h3>🔥 Em promoção (abaixo do seu preço médio)</h3>${promo.length?promo.slice(0,10).map(x=>row(`<strong>${esc(x.name)}</strong><small>${esc(x.store)} · ${fmt(x.d)}</small>`,`<strong class="positive">${money(x.p)}${x.s}</strong><small>média ${money(x.avg)} (-${((1-x.p/x.avg)*100).toFixed(0)}%)</small>`)).join(''):'<p class="empty-state">Nenhum produto abaixo da média. Precisa de 3+ compras do mesmo produto.</p>'}</article>
  <article class="panel"><h3>⏰ Hora de repor</h3>${due.length?due.slice(0,12).map(x=>row(`<strong>${esc(x.name)}</strong><small>você costuma comprar a cada ~${x.med} dias</small>`,`<strong class="${x.left<=0?'negative':''}">${x.left<=0?'já passou da hora':'em ~'+x.left+' dia(s)'}</strong>`)).join(''):'<p class="empty-state">Quando houver histórico de compras repetidas, o app avisa o que deve estar acabando.</p>'}</article>
  <article class="panel"><h3>⚠ Preço subindo na mesma loja</h3>${up.length?up.slice(0,15).map(u=>row(`<strong>${esc(u.name)}</strong><small>${esc(u.store)} · ${fmt(u.d)}</small>`,`<strong class="negative">+${(u.ch*100).toFixed(0)}%</strong><small>${money(u.from)} → ${money(u.to)}${u.s}</small>`)).join(''):'<p class="empty-state">Nenhuma alta encontrada. Precisa de pelo menos duas compras do mesmo produto na mesma loja.</p>'}</article>
  <article class="panel"><h3>🏷 Onde comprar mais barato</h3><p class="tiny muted">Comparado por kg ou litro quando a embalagem informa o tamanho.</p>${cmp.length?cmp.slice(0,20).map(c=>row(`<strong>${esc(c.name)}</strong><small>Mais barato: ${esc(c.lo.sname)} · mais caro: ${esc(c.hi.sname)} (${money(c.hi.b)}${c.s})</small>`,`<strong class="positive">${money(c.lo.b)}${c.s}</strong><small>economia ${(c.save*100).toFixed(0)}%</small>`)).join(''):'<p class="empty-state">Quando o mesmo produto aparecer em lojas diferentes, a comparação surge aqui.</p>'}</article>
  <div class="content-grid"><article class="panel"><h3>Gastos por loja</h3>${bars(byStore)}</article><article class="panel"><h3>Gastos por tipo de item</h3>${bars(byGrp)}</article></div>
  <article class="panel"><h3>Gastos por categoria (lançamentos das notas)</h3>${Object.keys(byCat).length?bars(byCat):'<p class="empty-state">Sem lançamentos ligados às notas.</p>'}</article>
  ${limHtml}
  ${recHtml}
  <article class="panel"><h3>Produtos para revisar</h3><p class="tiny muted" id="mergeHint">Confira o tipo, marque se é recorrente ou remédio contínuo e toque em <b>✓ Concluído</b>: o produto sai desta lista e, nas próximas notas, é tratado sozinho. Só aparecem aqui os produtos novos.</p><div class="filters"><input id="prodSearch" placeholder="Buscar produto (busca em todos)"></div><label class="tiny muted" style="display:flex;gap:6px;align-items:center;margin:4px 0 8px"><input type="checkbox" id="showDone" style="width:auto"> Mostrar também os já concluídos</label><div id="prodList"></div></article>`;
  let openMerge=null;const gnames=[...Object.keys(GROUPS),'Outros'];
  const list=P.sort((a,b)=>String(b.buys[b.buys.length-1].d).localeCompare(String(a.buys[a.buys.length-1].d))||a.name.localeCompare(b.name,'pt-BR')),draw=()=>{const q=PRICE_NORM($('prodSearch').value),sd=$('showDone').checked,pend=list.filter(p=>!(flags[p.key]||{}).revisado).length;$('mergeHint').dataset.n=pend;$('prodList').innerHTML=(pend===0&&!q&&!sd?'<p class="empty-state">✓ Nenhum produto para revisar. Os novos aparecem aqui quando entrarem em uma nota.</p>':'')+list.filter(p=>q||sd||!(flags[p.key]||{}).revisado).filter(p=>!q||PRICE_NORM(p.name).includes(q)).slice(0,40).map(p=>{const l=p.buys,la=l[l.length-1],pv=l.length>1?l[l.length-2]:null,ch=pv?(la.b-pv.b)/pv.b*100:null,g=groupOf(p.name,ov[p.key]);
    const mg=p.merged.map(m=>`<small>＋ junto com “${esc(m.n)}” <button class="text-button" data-unmerge="${esc(m.k)}" style="font-size:11px">separar</button></small>`).join('');
    const mp=openMerge===p.key?`<small style="display:block;margin-top:6px">Este produto é o mesmo que:<br><select id="mergeSel" style="max-width:100%;padding:4px;font-size:12px"><option value="">Escolha…</option>${list.filter(x=>x.key!==p.key).map(x=>`<option value="${esc(x.key)}">${esc(x.name)}</option>`).join('')}</select> <button class="secondary compact" data-mergeok="${esc(p.key)}" data-mn="${esc(p.name)}" type="button">Juntar</button> <button class="text-button" data-mergeno="1" style="font-size:11px">cancelar</button></small>`:'';
    return`<div class="tx-row"><div><strong>${esc(p.name)}</strong><small>${l.length} compra(s) · ${esc(la.sname)}, ${fmt(la.d)}</small>${mg}<small style="display:block;margin-top:2px">Tipo: <select data-grp="${esc(p.key)}" style="padding:4px;font-size:11px">${gnames.map(n=>`<option${n===g?' selected':''}>${n}</option>`).join('')}</select> · <button class="text-button" data-flag="${esc(p.key)}|recorrente" style="font-size:11px">${(flags[p.key]||{}).recorrente?'🔁 recorrente ✓':'🔁 recorrente'}</button> · <button class="text-button" data-flag="${esc(p.key)}|remedio" style="font-size:11px">${(flags[p.key]||{}).remedio?'💊 contínuo ✓':'💊 remédio contínuo'}</button> · <button class="text-button" data-merge="${esc(p.key)}" style="font-size:11px">juntar com outro nome</button></small>${(flags[p.key]||{}).revisado?`<small><button class="text-button" data-reopen="${esc(p.key)}" style="font-size:11px">✓ concluído · reabrir</button></small>`:`<button class="primary compact" data-done="${esc(p.key)}" data-g="${esc(g)}" style="margin-top:8px" type="button">✓ Concluído</button>`}${mp}</div><div style="text-align:right"><strong>${money(la.b)}${sfx(p)}</strong>${ch==null?'':`<small class="${ch>0?'negative':'positive'}">${ch>0?'+':''}${ch.toFixed(0)}%</small>`}</div></div>`}).join('')||'<p class="empty-state">Nada encontrado.</p>'};draw();window.scrollTo(0,sy);requestAnimationFrame(()=>window.scrollTo(0,sy));
  $('prodSearch').addEventListener('input',draw);$('showDone').addEventListener('change',draw);
  box.onchange=async e=>{const s=e.target.closest('[data-grp]');if(s){const r=await client.from('item_groups').upsert({family_id:family,product_key:s.dataset.grp,grp:s.value},{onConflict:'family_id,product_key'});if(r.error)return toast('Não salvou: '+r.error.message);ov[s.dataset.grp]=s.value;toast('Tipo salvo.');draw()}};
  box.onclick=async e=>{const m=e.target.closest('[data-merge]'),ok=e.target.closest('[data-mergeok]'),no=e.target.closest('[data-mergeno]'),um=e.target.closest('[data-unmerge]'),d=e.target.closest('[data-sldel]'),a=e.target.closest('#slAdd');
    const rc=e.target.closest('[data-rec]'),ie=e.target.closest('[data-iedit]'),id_=e.target.closest('[data-idel]'),re=e.target.closest('[data-redit]'),rd=e.target.closest('[data-rdel]'),ls=e.target.closest('#limSave');
    if(rc){window._openRec=window._openRec===rc.dataset.rec?null:rc.dataset.rec;renderPrices();return}
    if(ie){const d=prompt('Nome do item:',ie.dataset.d);if(d===null)return;const q=prompt('Quantidade:',ie.dataset.q);if(q===null)return;const t=prompt('Valor do item (R$):',ie.dataset.t);if(t===null)return;const tv=parseFloat(String(t).replace(',','.')),qv=parseFloat(String(q).replace(',','.'));if(!d.trim()||!isFinite(tv))return toast('Valor inválido.');const r=await client.from('shop_receipt_items').update({description:d.trim(),quantity:isFinite(qv)?qv:null,total:tv,unit_price:isFinite(qv)&&qv>0?Math.round(tv/qv*10000)/10000:null}).eq('id',ie.dataset.iedit);if(r.error)return toast('Não salvou: '+r.error.message);toast('Item corrigido.');renderPrices();return}
    if(id_){if(!confirm('Excluir este item da nota?'))return;const r=await client.from('shop_receipt_items').delete().eq('id',id_.dataset.idel);if(r.error)return toast(r.error.message);toast('Item excluído.');renderPrices();return}
    if(re){const s=prompt('Loja:',re.dataset.s);if(s===null)return;const t=prompt('Valor total pago (R$):',re.dataset.t);if(t===null)return;const tv=parseFloat(String(t).replace(',','.'));if(!isFinite(tv)||tv<=0)return toast('Valor inválido.');const r=await client.from('shop_receipts').update({store:s.trim()||null,total:tv}).eq('id',re.dataset.redit);if(r.error)return toast('Não salvou: '+r.error.message);await client.from('shop_receipt_items').update({store:s.trim()||null}).eq('receipt_id',re.dataset.redit);await client.from('transactions').update({amount:tv,description:'NF '+(s.trim()||'')}).eq('receipt_id',re.dataset.redit);toast('Nota corrigida.');try{await loadAll?.()}catch(_){}renderPrices();return}
    if(rd){if(!confirm('Excluir a nota inteira, a foto e o lançamento ligado a ela?'))return;try{const r0=recs.find(x=>x.id===rd.dataset.rdel);if((r0.photo_paths||[]).length)await client.storage.from('receipts').remove(r0.photo_paths)}catch(_){}const t=await client.from('transactions').delete().eq('receipt_id',rd.dataset.rdel);if(t.error)return toast(t.error.message);const r=await client.from('shop_receipts').delete().eq('id',rd.dataset.rdel);if(r.error)return toast(r.error.message);window._openRec=null;toast('Nota excluída.');try{await loadAll?.()}catch(_){}renderPrices();return}
    if(ls){const inp=[...box.querySelectorAll('[data-lim]')];for(const i of inp){const g=i.dataset.lim,v=parseFloat(String(i.value).replace(',','.'));if(isFinite(v)&&v>0){const r=await client.from('item_budgets').upsert({family_id:family,grp:g,amount:v},{onConflict:'family_id,grp'});if(r.error)return toast('Não salvou: '+r.error.message)}else await client.from('item_budgets').delete().eq('family_id',family).eq('grp',g)}toast('Limites salvos.');renderPrices();return}
    const rp=e.target.closest('[data-rphoto]'),ra=e.target.closest('[data-rattach]');
    if(rp){const r0=recs.find(x=>x.id===rp.dataset.rphoto);showReceiptPhotos(r0.photo_paths||[]);return}
    if(ra){const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.onchange=async()=>{const f=inp.files[0];if(!f)return;try{toast('Guardando a foto…');const b=await window._rcShrink(f),r0=recs.find(x=>x.id===ra.dataset.rattach),old=r0.photo_paths||[],np=await uploadReceiptPhotos(r0.id,[b],old.length),mm=parseInt(prompt('Guardar a foto por quantos meses? (6, 12, 18 ou 999 para sem prazo)','6'))||6;const u=await client.from('shop_receipts').update({photo_paths:[...old,...np],photo_expires_on:mm>=999?null:addMonthsISO(localToday(),mm)}).eq('id',r0.id);if(u.error)throw u.error;toast('Foto anexada.');renderPrices()}catch(er){toast('Não guardou: '+(er.message||er))}};inp.click();return}
    if(e.target.closest('#autoKeep')){const pend=recs.filter(r=>(r.photo_paths||[]).length&&!r.photo_expires_on);if(!pend.length)return;if(!confirm('Definir o prazo de 6 meses (a partir da data da nota) para '+pend.length+' foto(s) sem prazo?\n\n'+pend.map(r=>(r.store||'Nota')+' ('+fmt(r.receipt_date)+')').join('\n')+'\n\nFotos já vencidas serão apagadas na próxima limpeza diária. Os itens e valores da nota ficam.'))return;for(const r of pend){const u=await client.from('shop_receipts').update({photo_expires_on:addMonthsISO(r.receipt_date,6)}).eq('id',r.id);if(u.error)return toast(u.error.message)}toast('Prazo de 6 meses definido.');renderPrices();return}
    const rk=e.target.closest('[data-rkeep]');
    if(rk){const r0=recs.find(x=>x.id===rk.dataset.rkeep),mm=prompt('Manter a foto por mais quantos meses, a partir de hoje? (6, 12, 18 ou 999 para sem prazo)','12');if(mm===null)return;const n=parseInt(mm);if(!(n>0))return toast('Número inválido.');const u=await client.from('shop_receipts').update({photo_expires_on:n>=999?null:addMonthsISO(localToday(),n)}).eq('id',r0.id);if(u.error)return toast(u.error.message);toast('Prazo alterado.');renderPrices();return}
    const fg=e.target.closest('[data-flag]'),sa=e.target.closest('[data-sugadd]'),sn=e.target.closest('[data-sugno]');
    if(fg){const fv=fg.dataset.flag,ix=fv.lastIndexOf('|'),k=fv.slice(0,ix),f=fv.slice(ix+1);const on=(flags[k]||{})[f];const r=on?await client.from('product_flags').delete().eq('family_id',family).eq('product_key',k).eq('flag',f):await client.from('product_flags').upsert({family_id:family,product_key:k,flag:f},{onConflict:'family_id,product_key,flag'});if(r.error)return toast('Não salvou: '+r.error.message);const fo=flags[k]||(flags[k]={});if(on)delete fo[f];else fo[f]=1;toast(on?'Marcação removida.':'Marcado.');draw();return}
    if(sa){const r=await client.from('shopping_list').insert({family_id:family,product_key:sa.dataset.sugadd,name:sa.dataset.n,qty:1});if(r.error)return toast('Não salvou: '+r.error.message);renderPrices();return}
    if(sn){const u=new Date(Date.now()+21*864e5).toISOString().slice(0,10);const r=await client.from('product_flags').upsert({family_id:family,product_key:sn.dataset.sugno,flag:'nao_preciso',until:u},{onConflict:'family_id,product_key,flag'});if(r.error)return toast('Não salvou: '+r.error.message);toast('Ok, não sugiro por 3 semanas.');renderPrices();return}
    const dn=e.target.closest('[data-done]'),ro=e.target.closest('[data-reopen]');
    if(dn){const r1=await client.from('item_groups').upsert({family_id:family,product_key:dn.dataset.done,grp:dn.dataset.g},{onConflict:'family_id,product_key'});const r2=await client.from('product_flags').upsert({family_id:family,product_key:dn.dataset.done,flag:'revisado'},{onConflict:'family_id,product_key,flag'});if(r1.error||r2.error)return toast('Não salvou: '+(r1.error||r2.error).message);ov[dn.dataset.done]=dn.dataset.g;(flags[dn.dataset.done]||(flags[dn.dataset.done]={})).revisado=1;toast('Concluído. Nas próximas notas este produto é tratado sozinho.');draw();return}
    if(ro){const r=await client.from('product_flags').delete().eq('family_id',family).eq('product_key',ro.dataset.reopen).eq('flag','revisado');if(r.error)return toast(r.error.message);delete (flags[ro.dataset.reopen]||{}).revisado;draw();return}
    if(m){openMerge=openMerge===m.dataset.merge?null:m.dataset.merge;draw();return}
    if(no){openMerge=null;draw();return}
    if(ok){const tk=$('mergeSel').value;if(!tk)return toast('Escolha com qual produto juntar.');const tp=list.find(x=>x.key===tk);const r=await client.from('product_aliases').upsert({family_id:family,alias_key:ok.dataset.mergeok,target_key:tk,target_name:tp.name},{onConflict:'family_id,alias_key'});if(r.error)return toast('Não salvou: '+r.error.message);toast('Produtos juntados.');openMerge=null;renderPrices();return}
    if(um){const r=await client.from('product_aliases').delete().eq('family_id',family).eq('alias_key',um.dataset.unmerge);if(r.error)return toast(r.error.message);toast('Separado.');renderPrices();return}
    if(d){const r=await client.from('shopping_list').delete().eq('id',d.dataset.sldel);if(r.error)return toast(r.error.message);renderPrices()}
    if(a){const nm=$('slName').value.trim(),q=Math.max(1,parseInt($('slQty').value)||1);if(!nm)return;const p=P.find(x=>x.name===nm);const r=await client.from('shopping_list').insert({family_id:family,product_key:p?p.key:null,name:nm,qty:q});if(r.error)return toast('Não salvou: '+r.error.message);renderPrices()}};
  }catch(e){box.innerHTML='<div class="panel empty-state">Não consegui carregar as notas: '+esc(e.message||e)+'</div>'}}

/* Foto da nota: guarda em bucket privado e mostra depois */
const b64blob=b=>{const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Blob([u],{type:'image/jpeg'})};
async function uploadReceiptPhotos(receiptId,b64list,startAt=0){const paths=[];for(let i=0;i<b64list.length;i++){const p=`${family}/${receiptId}/${Date.now()}_${startAt+i}.jpg`;const r=await client.storage.from('receipts').upload(p,b64blob(b64list[i]),{contentType:'image/jpeg'});if(r.error)throw r.error;paths.push(p)}return paths}
async function showReceiptPhotos(paths){const d=document.createElement('dialog');d.className='modal';d.style.cssText='padding:10px;width:min(96vw,640px);max-height:92dvh;overflow:auto';d.innerHTML='<div class="modal-head" style="margin-bottom:8px"><strong>Foto da nota</strong><button class="close" type="button" id="phClose">×</button></div><div id="phBody">Carregando…</div>';document.body.appendChild(d);d.showModal();const close=()=>{d.close();d.remove()};d.querySelector('#phClose').onclick=close;d.addEventListener('click',e=>{if(e.target===d)close()});
  const out=[];for(const p of paths){const r=await client.storage.from('receipts').createSignedUrl(p,600);if(r.data?.signedUrl)out.push(`<img src="${r.data.signedUrl}" style="width:100%;margin-bottom:8px;border-radius:8px">`)}d.querySelector('#phBody').innerHTML=out.join('')||'Não consegui abrir a foto.'}

const addMonthsISO=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setMonth(d.getMonth()+n);return d.toISOString().slice(0,10)};

/* Extras da aba Plano: painel da viagem, calendário de caixa, gastos que se repetem, direitos/prazos e rotina semanal */
function adjustExtras(PL,D,calc,pur){const box=document.getElementById('adjustExtra');if(!box)return;
  const saveP=async()=>{const r=await client.from('family_plan').upsert({family_id:family,data:PL,updated_at:new Date().toISOString()},{onConflict:'family_id'});if(r.error)toast('Não salvou: '+r.error.message)};
  const c=calc(),P=c.P,teto=Number(P.viagemTeto)||15000,H=(history&&history.length?history:transactions)||[];
  const catName=id=>(categories.find(x=>x.id===id)||{}).name||'';
  // 1) viagem
  const tx=H.filter(t=>t.type==='expense'&&/^viagem/i.test(catName(t.category_id))&&['normal','donation',null,undefined].includes(t.movement_kind)).sort((x,y)=>String(y.occurred_on).localeCompare(String(x.occurred_on)));
  const gasto=tx.reduce((s,t)=>s+Number(t.amount),0),rest=teto-gasto,pct=Math.min(100,gasto/Math.max(1,teto)*100);
  const today=new Date(Date.now()-4*3600e3).toISOString().slice(0,10),ini='2026-12-11',fim='2026-12-20';
  const dd=(x,y)=>Math.round((new Date(y+'T12:00:00Z')-new Date(x+'T12:00:00Z'))/864e5);
  const diasRest=today<ini?dd(ini,fim)+1:Math.max(1,dd(today,fim)+1);
  const cor=pct>=100?'var(--red)':pct>=80?'#e8742a':'var(--green2)';
  const brd=iso=>String(iso).slice(8,10)+'/'+String(iso).slice(5,7);
  const viagem=`<article class="panel"><h3>✈ Painel da viagem (Paraty, 11 a 20/12)</h3><p class="tiny muted">Soma os lançamentos das categorias "Viagem" (hotel, combustível, passeios, refeições) contra o seu teto de ${money(teto)}. O teto pode ser alterado em "Seus números".</p>
  <div class="metric-grid"><div class="metric"><span>Gasto até agora</span><strong>${money(gasto)}</strong><small>${Math.round(pct)}% do teto</small></div><div class="metric ${rest<0?'':'highlight'}"><span>Ainda pode gastar</span><strong>${money(Math.max(0,rest))}</strong><small>${rest<0?'passou '+money(-rest)+' do teto':'até o teto'}</small></div><div class="metric"><span>Por dia ${today<ini?'(10 dias)':'(dias que faltam)'}</span><strong>${money(Math.max(0,rest)/diasRest)}</strong><small>${diasRest} dia(s)</small></div></div>
  <div class="bar-track" style="margin:10px 0"><div class="bar-fill" style="width:${pct}%;background:${cor}"></div></div>
  <p style="font-size:13px;line-height:1.5">${pct>=100?'O teto foi atingido. Daqui para frente, só o essencial.':pct>=80?'Passou de 80% do teto. Vale segurar passeios e refeições mais caras.':'Dentro do planejado. Lance as notas da viagem no app para este painel acompanhar.'}</p>
  ${tx.length?'<div class="tiny muted" style="margin-top:6px">Últimos lançamentos</div>'+tx.slice(0,8).map(t=>`<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:3px 0;border-bottom:1px solid var(--line,#0001)"><span>${brd(t.occurred_on)} · ${esc(String(t.description||t.counterparty||'').slice(0,40))}</span><strong>${money(t.amount)}</strong></div>`).join(''):'<p class="tiny muted">Ainda não há lançamentos em categorias "Viagem".</p>'}</article>`;
  // 2) calendário de caixa
  const now=new Date(Date.now()-4*3600e3),mes=m=>{const d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+m-1,1));return d.toLocaleDateString('pt-BR',{month:'short',year:'2-digit',timeZone:'UTC'})};
  const linhas=c.rows.filter(r=>r.m<=8),zero=c.contaZero;
  let prevC=(Number(P.conta)||0)-(Number(P.faturas)||0),acum=0;
  const L2=linhas.map(r=>{const need=Math.max(0,r.sai-r.ent),draw=Math.min(Math.max(prevC,0),need),ret=need-draw;prevC=r.conta;acum+=ret;return {...r,need,ret,acum}});
  const fonte=investments.filter(i=>!['EQUITY','ETF'].includes(i.type)&&Number(i.balance)>0).map(i=>({n:i.name||'Investimento',b:Number(i.balance),d:i.due_date||null})).sort((x,y)=>(x.d?1:0)-(y.d?1:0)||String(x.d||'').localeCompare(String(y.d||''))||y.b-x.b);
  const totRet=L2.length?L2[L2.length-1].acum:0;let restR=totRet;
  const dest=fonte.map(f=>{const t=Math.min(f.b,restR);restR-=t;return {...f,t}}).filter(f=>f.t>0);
  const rend=L2.length?L2[0].y:0,medNeed=L2.length?L2.reduce((x,r)=>x+r.need,0)/L2.length:0,semRenda=(Number(P.gasto)||0);
  const caixa=`<article class="panel"><h3>📅 Calendário de caixa</h3><p class="tiny muted">Mês a mês: o que entra, o que sai, quanto falta cobrir e quanto precisa sair dos investimentos.</p>
  <p style="font-size:13px;line-height:1.5">${zero?`A conta dura até <b>${mes(zero)}</b> (mês ${zero}). A renda do seguro entra do mês ${Math.round(P.rendaInicio)||1} ao mês ${(Math.round(P.rendaInicio)||1)+P.rendaMeses-1}.`:'A conta não zera nos próximos anos pelas estimativas atuais.'}</p>
  <div class="metric-grid"><div class="metric"><span>Para pagar tudo</span><strong>${money(semRenda+(L2[0]?L2[0].parc+L2[0].via:0))}</strong><small>gasto + parcelas no 1º mês</small></div><div class="metric"><span>Rendimento líquido/mês</span><strong>${money(rend)}</strong><small>o que os investimentos geram</small></div><div class="metric"><span>Sem seguro, falta</span><strong>${money(Math.max(0,semRenda-rend))}</strong><small>por mês, além do rendimento</small></div></div>
  <p style="font-size:13px;line-height:1.5">${rend>=semRenda?'✅ O rendimento cobre o gasto mensal: dá para viver só dele sem mexer no patrimônio.':`⚠ O gasto de ${money(semRenda)} é maior que o rendimento de ${money(rend)}. Cada mês sem renda consome cerca de ${money(semRenda-rend)} do patrimônio. Para parar de mexer no principal, o gasto precisa cair para ${money(rend)} ou entrar uma renda de ${money(semRenda-rend)}.`}</p>
  <div style="overflow-x:auto"><table style="width:100%;font-size:12px;border-collapse:collapse"><thead><tr style="text-align:left"><th>Mês</th><th>Entra</th><th>Sai</th><th>Falta</th><th>Tirar do invest.</th><th>Conta</th></tr></thead><tbody>${L2.map(r=>`<tr style="border-top:1px solid var(--line,#0001)"><td>${mes(r.m)}${r.via?' ✈':''}</td><td>${money(r.ent)}</td><td>${money(r.sai)}${r.parc?`<br><small class="muted">parcelas ${money(r.parc)}</small>`:''}</td><td>${r.need?money(r.need):'—'}</td><td>${r.ret>0.5?`<b style="color:${r.ret>r.y?'var(--red)':'inherit'}">${money(r.ret)}</b><br><small class="muted">${r.ret<=r.y?'dentro do rendimento':'usa principal'}</small>`:'—'}</td><td><b style="color:${r.conta<=0.5?'var(--red)':'inherit'}">${money(r.conta)}</b></td></tr>`).join('')}</tbody></table></div>
  ${dest.length?`<h4 style="margin:12px 0 4px">De onde tirar (${L2.length} meses: ${money(totRet)})</h4><p class="tiny muted">Ordem sugerida: o que tem liquidez e não tem vencimento primeiro; CDBs com prazo ficam por último para não perder rendimento.</p>${dest.map(f=>`<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:3px 0;border-bottom:1px solid var(--line,#0001)"><span>${esc(String(f.n).slice(0,38))}${f.d?` · vence ${String(f.d).slice(8,10)+"/"+String(f.d).slice(5,7)+"/"+String(f.d).slice(0,4)}`:' · liquidez diária'}</span><strong>${money(f.t)}</strong></div>`).join('')}`:'<p class="tiny muted">Nos próximos meses a conta cobre tudo, sem precisar resgatar investimentos.</p>'}
  <p class="tiny muted" style="margin-top:6px">Estimativa com os valores da aba Plano. O CDB Objetivo do Bradesco entra só quando estiver na lista de investimentos. Resgates em fundos podem ter imposto (come-cotas já descontado no saldo).</p></article>`;
  // 3) gastos que se repetem
  const lim=new Date(Date.now()-135*864e5).toISOString().slice(0,10),norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\d+\/\d+|\d+/g,' ').replace(/[^a-z ]/g,' ').replace(/\b(pix|compra|cartao|pagto|pagamento|debito|credito|em|de|do|da)\b/g,' ').replace(/\s+/g,' ').trim().slice(0,28);
  const grp={};H.filter(t=>t.type==='expense'&&t.movement_kind==='normal'&&t.occurred_on>=lim&&!(t.installment_total>1)&&!/^viagem/i.test(catName(t.category_id))).forEach(t=>{const k=norm(t.description||t.counterparty);if(k.length<3)return;const g=grp[k]||(grp[k]={k,nome:t.description||t.counterparty,meses:new Set(),tot:0,n:0,cat:catName(t.category_id)});g.meses.add(String(t.occurred_on).slice(0,7));g.tot+=Number(t.amount);g.n++});
  const rec=Object.values(grp).filter(g=>g.meses.size>=3).map(g=>({...g,med:g.tot/g.meses.size})).sort((x,y)=>y.med-x.med).slice(0,15);
  PL.cortes=PL.cortes||[];const econ=rec.filter(g=>PL.cortes.includes(g.k)).reduce((s,g)=>s+g.med,0);
  const recH=`<article class="panel"><h3>🔁 Gastos que se repetem</h3><p class="tiny muted">Despesas que aparecem em 3 ou mais meses dos últimos 4 meses (sem parcelas e sem viagem), com a média por mês. Marque o que você pretende cortar. Isso só soma a economia; nada é alterado nos lançamentos.</p>
  ${rec.length?rec.map(g=>`<label style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line,#0001);font-size:13px"><input type="checkbox" data-corte="${esc(g.k)}" ${PL.cortes.includes(g.k)?'checked':''}><span style="flex:1">${esc(String(g.nome).slice(0,36))}<br><small class="muted">${esc(g.cat||'Sem categoria')} · ${g.meses.size} meses</small></span><strong>${money(g.med)}</strong></label>`).join(''):'<p class="tiny muted">Ainda não encontrei despesas repetidas suficientes.</p>'}
  <p id="econCortes" style="font-size:13px;margin-top:8px">Economia marcada: <b>${money(econ)}</b> por mês (${money(econ*12)} por ano).</p></article>`;
  // 4) direitos e prazos + 5) rotina semanal
  PL.checks=PL.checks||{};
  const chk=(id,t)=>`<label style="display:flex;gap:8px;align-items:flex-start;padding:6px 0;font-size:13px;line-height:1.4"><input type="checkbox" data-check="${id}" ${PL.checks[id]?'checked':''} style="margin-top:3px"><span>${t}</span></label>`;
  const dir=`<article class="panel"><h3>📋 Para conferir (fora do app)</h3><p class="tiny muted">Eu não sei os detalhes do seu caso. Confirme cada item com o órgão, o banco ou a empresa.</p>
  ${chk('seg','Datas e número de parcelas do seguro-desemprego, e o que exige para continuar recebendo')}${chk('fgts','Saldo de FGTS e se há valor a que você tem direito')}${chk('consorcio','Consórcio: se há opção de reduzir a parcela, adiar ou trocar a forma de pagamento')}${chk('seguroCarro','Seguro do carro: pedir nova cotação e ver se baixa o valor')}${chk('fatura','Diferenças nas faturas (R$ 30,84, R$ 138,90 e R$ 58,09): conferir no extrato do banco')}${chk('assin','Cancelar o que sobrou da lista "Gastos que se repetem"')}${chk('renda','Contato com possíveis renda nova (vagas, clientes, trabalhos avulsos)')}</article>
  <article class="panel"><h3>🗓 Rotina de 10 minutos por semana</h3><p class="tiny muted">No domingo, com a Grazi. O aviso do resumo semanal chega no celular.</p>
  ${chk('w1','Ver o gasto da semana contra o orçamento do mês (aba Orçamentos)')}${chk('w2','Lançar ou conferir as notas da semana (aba Preços)')}${chk('w3','Olhar as faturas dos próximos 7 dias na aba Cartões')}${chk('w4','Escolher um corte pequeno para a semana que vem')}<p class="tiny muted">As marcações ficam salvas, mas você pode desmarcar a cada semana.</p></article>`;
  box.innerHTML=viagem+caixa+recH+dir;
  box.onchange=async e=>{const t=e.target;if(t.dataset.corte!=null&&t.dataset.corte!==''){const k=t.dataset.corte,s=new Set(PL.cortes);t.checked?s.add(k):s.delete(k);PL.cortes=[...s];const ec=rec.filter(g=>s.has(g.k)).reduce((x,g)=>x+g.med,0);document.getElementById('econCortes').innerHTML=`Economia marcada: <b>${money(ec)}</b> por mês (${money(ec*12)} por ano).`;await saveP()}else if(t.dataset.check){PL.checks[t.dataset.check]=t.checked;await saveP()}};
}

/* Ideias de negócio: quanto a família pode arriscar e ponto de equilíbrio de cada ideia */
async function renderBusiness(){const box=$('businessContent');if(!box)return;
  try{const pl=await client.from('family_plan').select('data').eq('family_id',family).maybeSingle();
  const PL=Object.assign({},pl.data?.data||{}),Dp=Object.assign({renda:2518,aporte:150000,conta:60000,faturas:0,gasto:11000,viagem:13400},PL);
  const inv0=investments.reduce((s,i)=>s+(Number(i.balance)||0),0);
  const N=PL.negocio=Object.assign({reservaMeses:24,tetoPct:20,ideias:null,mud:{}},PL.negocio||{});N.mud=Object.assign({frete:'',caucao:'',duplo:'',aluguelDif:'',vidaDif:'',escola:'',extra:''},N.mud||{});
  if(!N.ideias)N.ideias=[{nome:'Sorvete ou água de coco'},{nome:'Loja de roupas femininas'},{nome:'Franquia'}].map(x=>({...x,invest:'',giro:'',fixo:'',preco:'',cv:'',vendas:''}));
  const n=v=>Number(String(v??'').replace(',','.'))||0,pc=(x,y)=>y>0?Math.round(x/y*100):0;
  let t=null;const save=()=>{clearTimeout(t);t=setTimeout(async()=>{const r=await client.from('family_plan').upsert({family_id:family,data:PL,updated_at:new Date().toISOString()},{onConflict:'family_id'});if(r.error)toast('Não salvou: '+r.error.message)},700)};
  const topo=()=>{const pat=inv0+n(Dp.aporte)+n(Dp.conta)-n(Dp.faturas)-n(Dp.viagem),res=n(N.reservaMeses)*n(Dp.gasto),disp=Math.max(0,pat-res),rec=Math.min(disp,Math.max(0,pat)*n(N.tetoPct)/100);return{pat,res,disp,rec}};
  const drawTop=()=>{const T=topo();$('bzTop').innerHTML=`<div class="metric-grid"><div class="metric"><span>Patrimônio estimado</span><strong>${money(T.pat)}</strong><small>investimentos + conta, depois da viagem e das faturas</small></div><div class="metric"><span>Reserva intocável</span><strong>${money(T.res)}</strong><small>${n(N.reservaMeses)} meses de gasto sem renda</small></div><div class="metric"><span>Sobra para arriscar</span><strong>${money(T.disp)}</strong><small>patrimônio − reserva</small></div><div class="metric highlight"><span>Teto prudente</span><strong>${money(T.rec)}</strong><small>${n(N.tetoPct)}% do patrimônio, limitado ao que sobra</small></div></div>`;drawMud();N.ideias.forEach((_,i)=>drawIdea(i))};
  const drawMud=()=>{const M=N.mud,T=topo(),uni=n(M.frete)+n(M.caucao)+n(M.duplo)+n(M.escola)+n(M.extra),mes=n(M.aluguelDif)+n(M.vidaDif),el=document.getElementById('bzMudRes');if(!el)return;el.innerHTML=uni||mes?`<div class="metric-grid"><div class="metric"><span>Custo único da mudança</span><strong>${money(uni)}</strong><small>${pc(uni,T.pat)}% do patrimônio</small></div><div class="metric"><span>Diferença por mês</span><strong style="color:${mes>0?'var(--red)':'inherit'}">${money(mes)}</strong><small>${mes>0?'a mais que hoje':'a menos que hoje'}</small></div><div class="metric highlight"><span>Teto para o negócio depois de mudar</span><strong>${money(Math.max(0,T.rec-uni))}</strong><small>teto prudente − custo da mudança</small></div></div>`:'<p class="tiny muted">Preencha para ver o efeito da mudança no que sobra para o negócio.</p>'};
  const drawIdea=i=>{const d=N.ideias[i],el=document.getElementById('bzRes'+i);if(!el)return;const T=topo(),cap=n(d.invest)+n(d.giro),preco=n(d.preco),mg=preco*(1-n(d.cv)/100),pe=mg>0?Math.ceil(n(d.fixo)/mg):null,res=n(d.vendas)*mg-n(d.fixo),pay=res>0&&cap>0?Math.ceil(cap/res):null;
    el.innerHTML=cap||n(d.fixo)||preco?`<div class="metric-grid"><div class="metric"><span>Capital total</span><strong>${money(cap)}</strong><small>${pc(cap,T.pat)}% do patrimônio${T.rec>0?' · '+(cap<=T.rec?'dentro do teto':'acima do teto prudente'):''}</small></div><div class="metric"><span>Ponto de equilíbrio</span><strong>${pe==null?'—':pe+' vendas/mês'}</strong><small>${pe==null?'informe preço e custo':'para pagar os custos fixos'}</small></div><div class="metric"><span>Resultado por mês</span><strong style="color:${res<0?'var(--red)':'inherit'}">${money(res)}</strong><small>com ${n(d.vendas)} vendas/mês</small></div><div class="metric"><span>Retorno do capital</span><strong>${pay?pay+' meses':'—'}</strong><small>${res<=0&&n(d.vendas)?'ainda no prejuízo':'tempo para recuperar o capital'}</small></div></div>`:'<p class="tiny muted">Preencha os números para ver o resultado. Use estimativas honestas e, se puder, pesquisadas.</p>'};
  const F=[['invest','Investimento inicial (R$)','equipamentos, reforma, estoque inicial, taxa de franquia'],['giro','Capital de giro (R$)','dinheiro para segurar os primeiros meses sem lucro'],['fixo','Custos fixos por mês (R$)','aluguel, funcionários, luz, internet, contador, royalties fixos'],['preco','Preço médio por venda (R$)','ticket médio'],['cv','Custo variável (% do preço)','mercadoria, embalagem, taxas de cartão, royalties sobre venda'],['vendas','Vendas esperadas por mês','seja conservador']];
  const draw=()=>{box.innerHTML=`<article class="panel"><h3>Quanto a família pode arriscar</h3><p class="tiny muted">Usa o patrimônio e o gasto mensal da aba Plano. Quanto mais meses de reserva você mantém, menos sobra para o negócio. Não é recomendação financeira.</p><div class="form-grid"><label>Meses de reserva intocável<input id="bz_reservaMeses" type="number" inputmode="decimal" value="${N.reservaMeses}"></label><label>Teto de risco (% do patrimônio)<input id="bz_tetoPct" type="number" inputmode="decimal" value="${N.tetoPct}"></label></div><div id="bzTop"></div></article>
  ${N.ideias.map((d,i)=>`<article class="panel"><div style="display:flex;gap:8px;align-items:center"><input data-bz="${i}" data-f="nome" value="${esc(d.nome||'')}" style="flex:1;font-weight:700" aria-label="Nome da ideia"><button class="secondary" type="button" data-bzdel="${i}">Excluir</button></div><div class="form-grid" style="margin-top:8px">${F.map(([f,l,h])=>`<label>${l}<input data-bz="${i}" data-f="${f}" type="number" step="any" inputmode="decimal" value="${esc(d[f]??'')}" placeholder="${h}"></label>`).join('')}</div><div id="bzRes${i}"></div></article>`).join('')}
  <button class="primary" id="bzAdd" type="button">+ Nova ideia</button>
  <article class="panel"><h3>Mudança de cidade (litoral)</h3><p class="tiny muted">Custos de se mudar e de viver lá, além do negócio. Valores negativos na diferença mensal significam que ficaria mais barato.</p><div class="form-grid">${[['frete','Transporte da mudança (R$)','frete, embalagem, viagem'],['caucao','Depósito e caução do aluguel (R$)','novo imóvel'],['duplo','Aluguel duplicado (R$)','meses pagando dois lugares'],['escola','Escola e documentos (R$)','transferência, uniforme, material'],['extra','Imprevistos da mudança (R$)','reserve uns 20%'],['aluguelDif','Diferença de aluguel por mês (R$)','novo − atual'],['vidaDif','Diferença de custo de vida por mês (R$)','mercado, energia, transporte']].map(([f,l,h])=>`<label>${l}<input data-mud="${f}" type="number" step="any" inputmode="decimal" value="${esc(N.mud[f]??'')}" placeholder="${h}"></label>`).join('')}</div><div id="bzMudRes"></div></article>
  <article class="panel"><h3>Antes de decidir</h3><ul style="font-size:13px;line-height:1.6;padding-left:18px"><li><b>Seguro-desemprego:</b> abrir empresa ou MEI enquanto você recebe pode suspender ou cancelar as parcelas. Confirme no Ministério do Trabalho ou com um contador antes de abrir qualquer CNPJ.</li><li><b>Teste pequeno primeiro:</b> venda antes de montar estrutura (feira, evento, encomenda) para ver se há cliente.</li><li><b>Renda da casa:</b> a Grazi está sem renda há 13 meses e o seguro dura 5. O negócio precisa pagar os custos e também o que vocês retiram para viver, ou os dois precisam de outra renda enquanto ele não rende.</li><li><b>Licença na praia:</b> veja na prefeitura se é preciso autorização para vender e se há limite de vendedores.</li><li><b>Lugar e época:</b> sorvete e água de coco dependem de calor e de gente passando. Pesquise o ponto, o movimento e o que muda ao longo do ano.</li><li><b>Franquia:</b> pergunte o total real (taxa, estoque inicial, reforma, royalties e marketing) e fale com franqueados antigos.</li><li><b>Pró-labore:</b> some quanto vocês precisariam tirar por mês para viver e coloque como custo fixo.</li><li><b>Prazo:</b> a maioria dos negócios leva meses para dar lucro. O capital de giro cobre esse período.</li></ul></article>`;drawTop()};
  draw();
  box.oninput=e=>{const t0=e.target;if(t0.id==='bz_reservaMeses'||t0.id==='bz_tetoPct'){N[t0.id.slice(3)]=n(t0.value);drawTop();save();return}if(t0.dataset.mud){N.mud[t0.dataset.mud]=t0.value;drawMud();save();return}if(t0.dataset.bz!=null&&t0.dataset.bz!==''){N.ideias[+t0.dataset.bz][t0.dataset.f]=t0.dataset.f==='nome'?t0.value:t0.value;drawIdea(+t0.dataset.bz);save()}};
  box.onclick=e=>{if(e.target.closest('#bzAdd')){N.ideias.push({nome:'Nova ideia',invest:'',giro:'',fixo:'',preco:'',cv:'',vendas:''});save();draw()}const del=e.target.closest('[data-bzdel]');if(del&&confirm('Excluir esta ideia?')){N.ideias.splice(+del.dataset.bzdel,1);save();draw()}};
  }catch(e){box.innerHTML='<div class="panel empty-state">Não consegui abrir a tela: '+esc(e.message||e)+'</div>'}}

/* Plano de ajuste: renda temporária + rendimento, gasto, parcelas, viagem e quanto dura o patrimônio */
async function renderAdjust(){const box=$('adjustContent');if(!box)return;const sy=window.scrollY;
  try{const[pl,pr]=await Promise.all([client.from('family_plan').select('data').eq('family_id',family).maybeSingle(),client.from('bank_import_review').select('description,amount,installment_number,installment_total,transaction_date,account_id').eq('family_id',family).gt('installment_total',1).gte('transaction_date',new Date(Date.now()-70*864e5).toISOString().slice(0,10)).order('transaction_date',{ascending:false}).order('installment_number',{ascending:true}).limit(1500)]);
  const seen=new Set(),pur=[];for(const r of pr.data||[]){const k=r.description+'|'+r.installment_total+'|'+r.account_id;if(seen.has(k))continue;seen.add(k);if(r.installment_number<r.installment_total)pur.push({amt:Number(r.amount),left:r.installment_total-r.installment_number})}
  const parcMes=pur.reduce((s,x)=>s+x.amt,0),parcSaldo=pur.reduce((s,x)=>s+x.amt*x.left,0);
  const inv0=investments.reduce((s,i)=>s+(Number(i.balance)||0),0),bills0=openBills().reduce((s,b)=>s+Number(b.total_amount),0);
  const D=Object.assign({renda:2518,rendaMeses:5,aporte:150000,cdi:13.65,ir:22.5,conta:60000,faturas:Math.round(bills0),gasto:11000,viagem:13400,viagemMes:1,viagemTeto:15000,rendaInicio:2},pl.data?.data||{});const PL=Object.assign({},pl.data?.data||{});
  const F=[['renda','Renda mensal (seguro-desemprego, R$)'],['rendaInicio','Renda começa em qual mês (1 = este mês; 2 = janeiro)'],['rendaMeses','Por quantos meses a renda continua'],['aporte','Novo aporte em investimentos (R$)'],['cdi','CDI ao ano (%)'],['ir','Imposto sobre o rendimento (%)'],['conta','Dinheiro que fica na conta (R$)'],['faturas','Faturas de cartão a pagar agora (R$)'],['gasto','Gasto mensal, sem as parcelas do cartão (R$)'],['viagem','Viagem (R$, com o hotel)'],['viagemMes','Viagem daqui a quantos meses (1 = este mês)'],['viagemTeto','Teto da viagem (R$, alerta do painel)']];
  const val=id=>Number(String(document.getElementById('ad_'+id)?.value??D[id]).replace(',','.'))||0;
  const calc=()=>{const P={};F.forEach(([id])=>P[id]=val(id));const net=(Math.pow(1+P.cdi/100,1/12)-1)*(1-P.ir/100);let inv=inv0+P.aporte,conta=P.conta-P.faturas;if(conta<0){inv+=conta;conta=0}const start=conta+inv,rend0=inv*net,rows=[];let runway=null,contaZero=null;
    for(let m=1;m<=240;m++){const parc=pur.filter(x=>x.left>=m).reduce((s,x)=>s+x.amt,0),via=m===Math.round(P.viagemMes)?P.viagem:0,y=inv*net;inv+=y;const ri=Math.round(P.rendaInicio)||1,ent=(m>=ri&&m<ri+P.rendaMeses)?P.renda:0,sai=P.gasto+parc+via,cf=ent-sai;
      if(cf>=0)conta+=cf;else{const need=-cf,fc=Math.min(conta,need);conta-=fc;inv-=need-fc}
      const total=conta+inv;if(contaZero==null&&conta<=0.5)contaZero=m;if(m<=12||m%12===0)rows.push({m,ent,y,sai,parc,via,conta,total});if(total<=0&&runway==null){runway=m;break}}
    return{P,rend0,rows,runway,start,contaZero}};
  const yrs=m=>{const y=Math.floor(m/12),r=m%12;return (y?y+' ano'+(y>1?'s':''):'')+(y&&r?' e ':'')+(r?r+' mes'+(r>1?'es':''):'')||'0 mes'};
  const draw=()=>{const c=calc(),r1=c.rows[0],mx=Math.max(c.start,1);
    $('adjustOut').innerHTML=`<div class="metric-grid"><div class="metric"><span>Patrimônio de partida</span><strong>${money(c.start)}</strong><small>investimentos + conta, depois das faturas</small></div><div class="metric"><span>Rendimento líquido / mês</span><strong>${money(c.rend0)}</strong><small>sobre os investimentos</small></div><div class="metric"><span>Gasto no 1º mês</span><strong>${money(r1.sai-r1.via)}</strong><small>inclui ${money(r1.parc)} de parcelas</small></div><div class="metric highlight"><span>Duração do patrimônio</span><strong style="font-size:18px">${c.runway?yrs(c.runway):'mais de 20 anos'}</strong><small>sem nenhuma renda nova depois dos ${c.P.rendaMeses} meses de seguro</small></div></div>
    <article class="panel"><h3>Evolução do patrimônio</h3><p class="tiny muted">Mostra os 12 primeiros meses e depois cada aniversário. O rendimento fica reinvestido; quando falta dinheiro no mês, sai primeiro da conta e depois dos investimentos. Não considera inflação nem nova renda.</p>
    ${c.rows.map(x=>`<div style="margin:8px 0"><div style="display:flex;justify-content:space-between;font-size:12px;gap:8px"><span>${x.m<=12?'Mês '+x.m:yrs(x.m)}${x.via?' · ✈ viagem '+money(x.via):''}</span><strong>${money(x.total)}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${Math.max(0,Math.min(100,x.total/mx*100))}%;background:${x.total<mx*0.25?'var(--red)':x.total<mx*0.5?'#e8742a':'var(--green2)'}"></div></div><small class="muted">entra ${money(x.ent)} · sai ${money(x.sai)}${x.parc?' (parcelas '+money(x.parc)+')':''}</small></div>`).join('')}</article>
    <article class="panel"><h3>Leitura rápida</h3><p style="font-size:13px;line-height:1.5">A viagem de ${money(c.P.viagem)} representa <b>${Math.round(c.P.viagem/Math.max(1,c.start)*100)}%</b> do patrimônio. Parcelas do cartão: <b>${money(parcMes)}</b> por mês (saldo de ${money(parcSaldo)}); à medida que terminam, o gasto mensal diminui. Cada R$ 1.000 a menos de gasto por mês alonga o patrimônio em alguns meses; qualquer renda nova alonga muito mais.</p></article>`};
  box.innerHTML=`<article class="panel"><h3>Seus números</h3><p class="tiny muted">Altere e veja o efeito na hora. São estimativas para planejar, não recomendação financeira. O rendimento usa o CDI informado e o imposto escolhido (22,5% até 6 meses, 20%, 17,5% e 15% depois de 2 anos).</p><div class="form-grid">${F.map(([id,l])=>`<label>${l}<input id="ad_${id}" type="number" step="any" inputmode="decimal" value="${D[id]}"></label>`).join('')}</div><p class="tiny muted">Investido hoje no app: ${money(inv0)}. Parcelas do cartão ainda a pagar (das compras importadas): ${money(parcMes)} por mês.</p><button class="primary" id="adSave" type="button">Salvar valores</button></article><div id="adBudget"></div><div id="adjustOut"></div><div id="adjustExtra"></div>`;
  const bud=budgetModel(PL);
  const applyBud=()=>{const g=document.getElementById('ad_gasto'),f=document.getElementById('ad_faturas');if(PL.gastoAuto){if(g){g.value=Math.round(budgetTotal(bud,PL));g.readOnly=true}if(f){f.value=Math.round(bud.bills);f.readOnly=true}}else{if(g)g.readOnly=false;if(f)f.readOnly=false}};
  const saveBud=async()=>{await client.from('family_plan').upsert({family_id:family,data:Object.assign(PL,{gastoAuto:!!PL.gastoAuto,simMeta:!!PL.simMeta,gasto:val('gasto'),faturas:val('faturas')}),updated_at:new Date().toISOString()},{onConflict:'family_id'})};
  const drawBud=()=>{$('adBudget').innerHTML=budgetHtml(bud,PL)};
  drawBud();applyBud();
  draw();adjustExtras(PL,D,calc,pur);window.scrollTo(0,sy);box.oninput=e=>{const t=e.target;if(t.id&&t.id.startsWith('ad_')){draw();adjustExtras(PL,D,calc,pur)}};
  box.onchange=async e=>{const id=e.target.id;if(id==='bAuto'||id==='bSim'){if(id==='bAuto')PL.gastoAuto=e.target.checked;else PL.simMeta=e.target.checked;applyBud();drawBud();draw();adjustExtras(PL,D,calc,pur);await saveBud()}};
  box.onclick=async e=>{if(e.target.closest('#adSave')){const o={};F.forEach(([id])=>o[id]=val(id));const r=await client.from('family_plan').upsert({family_id:family,data:Object.assign(PL,o),updated_at:new Date().toISOString()},{onConflict:'family_id'});toast(r.error?'Não salvou: '+r.error.message:'Valores salvos.')}};
  }catch(e){box.innerHTML='<div class="panel empty-state">Não consegui montar o plano: '+esc(e.message||e)+'</div>'}}

/* ===== v100: meta mensal de gasto, sugestão de categorias pelo histórico, aviso de sincronização e compromissos dos próximos meses ===== */
let metaGasto=5000,planGastoRef=0,metaLoaded=false;
async function loadMeta(){if(metaLoaded||!client||!family)return;metaLoaded=true;try{const r=await client.from('family_plan').select('data').eq('family_id',family).maybeSingle();const d=r.data?.data||{};const v=Number(d.metaGasto);if(v>0)metaGasto=v;planGastoRef=Number(d.gasto)||0;renderExtras()}catch(e){metaLoaded=false}}
const _MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const monthAdd=(ym,k)=>{const d=new Date(ym+'-15T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+k);return d.toISOString().slice(0,7)};
const monthLabel=ym=>_MESES[Number(ym.slice(5,7))-1]+'/'+ym.slice(2,4);
const isNormalTx=t=>['normal','donation'].includes(t.movement_kind||'normal');
function goalHtml(){loadMeta();const ym=vmonth(),cur=month()===ym;
  const ts=transactions.filter(t=>String(t.occurred_on).slice(0,7)===ym&&t.type==='expense'&&isNormalTx(t));
  const total=ts.reduce((s,t)=>s+Number(t.amount),0),extra=ts.filter(t=>t.is_extraordinary).reduce((s,t)=>s+Number(t.amount),0),rec=total-extra;
  const pct=metaGasto>0?rec/metaGasto*100:0,color=pct>=100?'#b64d43':pct>=80?'#c98a1b':'#2f8f5b';
  let extraLine='';
  if(cur){const now=localToday(),d=Number(now.slice(8,10)),D=new Date(Number(now.slice(0,4)),Number(now.slice(5,7)),0).getDate(),left=D-d+1,perDay=Math.max(0,(metaGasto-rec)/left),proj=d>0?rec/d*D:rec;
    extraLine=`<p class="tiny muted" style="margin:6px 0 0">${rec>=metaGasto?`<b style="color:#b64d43">Meta do mês já ultrapassada em ${money(rec-metaGasto)}.</b>`:`Você ainda pode gastar <b>${money(metaGasto-rec)}</b> neste mês (${money(perDay)} por dia até o fim).`} No ritmo atual o mês fecha em <b>${money(proj)}</b>.</p>`}
  const ks=[1,2,3].map(k=>monthAdd(month(),-k)),avg=ks.reduce((s,k)=>s+transactions.filter(t=>String(t.occurred_on).slice(0,7)===k&&t.type==='expense'&&isNormalTx(t)&&!t.is_extraordinary).reduce((a,t)=>a+Number(t.amount),0),0)/3;
  const cmp=`<p class="tiny muted" style="margin:6px 0 0">Média real dos últimos 3 meses (sem extraordinários): <b>${money(avg)}</b>${planGastoRef?` · o Plano usa <b>${money(planGastoRef)}</b> por mês`:''}.</p>`;
  return `<article class="panel" id="goalPanel"><div class="panel-heading"><div><h3>🎯 Meta de gasto do mês</h3><p class="muted">${esc(monthLabel(ym))}: gasto sem extraordinários${extra?` (mais ${money(extra)} extraordinários)`:''}</p></div><div style="text-align:right"><strong style="font-size:22px">${money(rec)}</strong><br><small class="muted">de ${money(metaGasto)}</small></div></div><div style="height:12px;background:#e9e4d8;border-radius:8px;overflow:hidden"><div style="height:100%;width:${Math.min(100,pct).toFixed(1)}%;background:${color}"></div></div>${extraLine}${cmp}<div class="button-row" style="margin-top:8px;align-items:center"><input id="goalInput" type="number" min="0" step="100" value="${metaGasto}" style="max-width:130px" aria-label="Meta mensal"><button class="secondary compact" type="button" id="goalSave">Alterar meta</button></div></article>`}
document.addEventListener('click',async e=>{if(!e.target.closest('#goalSave'))return;const v=Number($('goalInput').value);if(!(v>0))return toast('Digite um valor maior que zero.');try{const r=await client.from('family_plan').select('data').eq('family_id',family).maybeSingle();const d=Object.assign({},r.data?.data||{},{metaGasto:v});const u=await client.from('family_plan').upsert({family_id:family,data:d,updated_at:new Date().toISOString()},{onConflict:'family_id'});if(u.error)throw u.error;metaGasto=v;renderExtras();toast('Meta atualizada.')}catch(err){toast('Não salvou: '+(err.message||err))}});

// Compromissos: parcelas de cartão que ainda vão cair + despesas que se repetem todo mês
function commitHtml(){try{
  const start=month(),months=[0,1,2].map(k=>monthAdd(start,k)),latest={};
  for(const t of transactions){if(t.type!=='expense'||!(t.installment_total>1)||!(t.installment_number>=1))continue;const k=[String(t.description||'').replace(/PARC(ELA)?\.?\s*\d+\s*\/\s*\d+/gi,'').replace(/\s+/g,' ').trim(),t.installment_total,t.account_id,Math.round(Number(t.amount))].join('|'),c=latest[k];if(!c||String(t.occurred_on)>String(c.occurred_on)||(String(t.occurred_on)===String(c.occurred_on)&&t.installment_number<c.installment_number))latest[k]=t}
  for(const k of Object.keys(latest)){if(String(latest[k].occurred_on).slice(0,7)<monthAdd(start,-2)||latest[k].installment_number>=latest[k].installment_total)delete latest[k]}
  const inst={};months.forEach(m=>inst[m]=[]);
  for(const t of Object.values(latest)){const left=t.installment_total-t.installment_number,m0=String(t.occurred_on).slice(0,7);for(let j=1;j<=left;j++){const m=monthAdd(m0,j);if(inst[m])inst[m].push({name:String(t.description||'').replace(/PARC(ELA)?\.?\s*\d+\s*\/\s*\d+/gi,'').replace(/\s+/g,' ').trim().slice(0,32),amt:Number(t.amount),n:t.installment_number+j,tot:t.installment_total})}}
  const rec=detectRecurring().filter(r=>r.type==='expense'&&!r.isParc),recSum=rec.reduce((s,r)=>s+r.amt,0);
  const sumOf=a=>a.reduce((s,x)=>s+x.amt,0);
  const cols=months.map(m=>{const l=inst[m].sort((a,b)=>b.amt-a.amt),tot=sumOf(l);return `<div style="flex:1;min-width:150px"><strong>${monthLabel(m)}</strong><br><span class="muted tiny">parcelas</span> <strong>${money(tot)}</strong><br><span class="muted tiny">fixos que se repetem</span> <strong>${money(recSum)}</strong><br><span class="tiny">total <b>${money(tot+recSum)}</b></span></div>`}).join('');
  const ends=Object.values(latest).map(t=>({name:String(t.description||'').replace(/PARC(ELA)?\.?\s*\d+\s*\/\s*\d+/gi,'').replace(/\s+/g,' ').trim().slice(0,28),amt:Number(t.amount),end:monthAdd(String(t.occurred_on).slice(0,7),t.installment_total-t.installment_number),left:t.installment_total-t.installment_number})).filter(x=>x.left>0&&x.end>=start&&x.end<=monthAdd(start,12)).sort((a,b)=>a.end.localeCompare(b.end)||b.amt-a.amt).slice(0,8);
  const endHtml=ends.length?`<p class="tiny muted" style="margin:10px 0 4px">Quando as parcelas terminam</p>${ends.map(x=>`<div class="tx-row" style="padding:4px 0"><div><strong>${esc(x.name)}</strong><small>última parcela em ${monthLabel(x.end)}</small></div><div><strong>${money(x.amt)}</strong><small class="muted"> /mês</small></div></div>`).join('')}`:'';
  return `<article class="panel"><div class="panel-heading"><div><h3>📅 Compromissos dos próximos meses</h3><p class="muted">Parcelas do cartão que ainda vão cair e despesas que costumam se repetir (consórcio, seguro, assinaturas…).</p></div></div><div class="button-row" style="gap:16px;align-items:flex-start">${cols}</div>${endHtml}</article>`}catch(e){return ''}}

// Sugerir categorias pelo que você já classificou antes (mesmo destinatário/loja)
const learnKey=d=>{let s=String(d||'').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'');s=s.replace(/DOCTO:?\s*\d+/g,' ').replace(/\b\d{1,2}\/\d{2}\b/g,' ').replace(/\bDES:?/g,' ').replace(/PIX ENVIADO|PIX RECEBIDO|COMPRA DEBITO|COMPRA D[EÉ]BITO|BOLETO|PAGTO ELETRON COBRANCA|TRANSFERENCIA|\bPIX\b/g,' ').replace(/[^A-Z ]/g,' ');const w=s.split(/\s+/).filter(x=>x.length>=3);return w.slice(0,2).join(' ')};
function learnSuggestions(){const by={};for(const t of transactions){if(t.type!=='expense'||!isNormalTx(t))continue;const k=learnKey(t.description);if(k.length<6)continue;(by[k]=by[k]||{c:{},u:[]});if(t.category_id)by[k].c[t.category_id]=(by[k].c[t.category_id]||0)+1;else by[k].u.push(t)}
  const out=[];for(const[k,o]of Object.entries(by)){if(!o.u.length)continue;const tot=Object.values(o.c).reduce((a,b)=>a+b,0);if(tot<2)continue;const[best,n]=Object.entries(o.c).sort((a,b)=>b[1]-a[1])[0];if(n/tot<0.8)continue;out.push({k,cat:best,ids:o.u.map(t=>t.id),n:o.u.length,sum:o.u.reduce((s,t)=>s+Number(t.amount),0),ex:o.u[0].description})}
  return out.sort((a,b)=>b.sum-a.sum)}
document.addEventListener('click',async e=>{
  if(e.target.closest('#learnBtn')){const box=$('learnBox');if(!box)return;const S=learnSuggestions();window.__learn=S;
    box.innerHTML=S.length?`<article class="panel"><h3>🧠 Sugestões pelo seu histórico</h3><p class="muted">Lançamentos sem categoria que se parecem com outros que você já classificou. Desmarque o que não quiser.</p>${S.map((s,i)=>`<label class="tx-row" style="cursor:pointer;gap:8px"><input type="checkbox" class="lrn" data-i="${i}" checked><div style="flex:1"><strong>${esc(s.ex.replace(/\s+/g,' ').slice(0,40))}</strong><small>${s.n} lançamento(s) · ${money(s.sum)}</small></div><div><strong>${esc(categories.find(c=>c.id===s.cat)?.name||'')}</strong></div></label>`).join('')}<div class="button-row" style="margin-top:8px"><button class="primary" type="button" id="learnApply">Aplicar selecionadas</button><button class="secondary" type="button" id="learnClose">Fechar</button></div></article>`:'<article class="panel"><p class="muted">Nenhuma sugestão segura agora. Classifique alguns lançamentos de cada destinatário e tente de novo.</p></article>';return}
  if(e.target.closest('#learnClose')){$('learnBox').innerHTML='';return}
  if(e.target.closest('#learnApply')){const S=window.__learn||[],sel=[...document.querySelectorAll('.lrn:checked')].map(x=>S[Number(x.dataset.i)]).filter(Boolean);if(!sel.length)return toast('Nada selecionado.');
    const btn=$('learnApply');btn.disabled=true;btn.textContent='Aplicando…';let n=0;
    try{for(const s of sel){const cb=categories.find(c=>c.id===s.cat)?.cost_behavior,upd={category_id:s.cat};if(cb==='fixed'||cb==='variable')upd.cost_behavior=cb;for(let i=0;i<s.ids.length;i+=100){const{error}=await client.from('transactions').update(upd).in('id',s.ids.slice(i,i+100));if(error)throw error}n+=s.ids.length}
      toast(n+' lançamento(s) classificados.');$('learnBox').innerHTML='';await loadAll()}catch(err){toast('Não foi possível aplicar: '+(err.message||err));btn.disabled=false;btn.textContent='Aplicar selecionadas'}}});

/* ===== v103: aviso quando o saldo de uma conta muda muito sem lançamentos que expliquem ===== */
let saldoBase=null,saldoLoading=false,saldoSaving=false;
async function loadSaldoBase(){if(saldoBase!==null||saldoLoading||!client||!family)return;saldoLoading=true;try{const r=await client.from('family_plan').select('data').eq('family_id',family).maybeSingle();saldoBase=r.data?.data?.saldos||{}}catch(e){saldoLoading=false;return}saldoLoading=false;renderExtras()}
async function saveSaldoBase(upd){if(saldoSaving||!Object.keys(upd).length)return;saldoSaving=true;try{const r=await client.from('family_plan').select('data').eq('family_id',family).maybeSingle();const d=Object.assign({},r.data?.data||{});d.saldos=Object.assign({},d.saldos||{},upd);const u=await client.from('family_plan').upsert({family_id:family,data:d,updated_at:new Date().toISOString()},{onConflict:'family_id'});if(!u.error)saldoBase=d.saldos}catch(e){}saldoSaving=false}
function saldoAlerts(){loadSaldoBase();if(saldoBase===null)return[];const L=[],upd={},nowIso=new Date().toISOString(),LIM=5000;
  for(const a of accounts){if(a.account_type!=='bank_account'||a.active===false||a.balance==null||!a.external_id)continue;const bal=Number(a.balance),base=saldoBase[a.id];
    if(!base){upd[a.id]={b:bal,at:nowIso};continue}
    const expl=history.filter(t=>t.account_id===a.id&&t.created_at&&String(t.created_at)>String(base.at)).reduce((s,t)=>s+(t.type==='income'?1:-1)*Number(t.amount),0),diff=(bal-base.b)-expl;
    if(Math.abs(diff)>LIM)L.push({lvl:'warn',t:`💸 O saldo da conta <b>${esc(accName(a.id))}</b> ${diff<0?'caiu':'subiu'} <b>${money(Math.abs(diff))}</b> sem lançamentos que expliquem (de ${money(base.b)} para ${money(bal)}). O banco costuma enviar os lançamentos no dia seguinte, então se foi uma aplicação ou um resgate seu, aguarde a próxima sincronização. Se não reconhecer o valor, confira no app do banco.`});
    else if(Math.abs(bal-base.b)>0.005)upd[a.id]={b:bal,at:nowIso}}
  if(Object.keys(upd).length)saveSaldoBase(upd);return L}

/* ===== v107: gasto mensal automático = contas fixas (último valor) + cartões (soma das faturas) + variável típico (mediana) ===== */
function budgetModel(PL){const R=detectRecurring().filter(r=>r.type==='expense'&&!r.isParc).sort((a,b)=>b.last-a.last);
  const now=localToday(),ms=[1,2,3,4,5,6].map(k=>monthAdd(now.slice(0,7),-k)),skip=/imposto|eletr|doac|doaç|viagem|extraord|darf/i,catN=id=>(categories.find(c=>c.id===id)||{}).name||'';
  const tot=ms.map(m=>history.filter(t=>t.type==='expense'&&String(t.occurred_on).slice(0,7)===m&&isNormalTx(t)&&!(t.installment_total>1)&&!t.is_extraordinary&&!skip.test(catN(t.category_id))).reduce((s,t)=>s+Number(t.amount),0)).filter(x=>x>0).sort((a,b)=>a-b);
  const med=tot.length?(tot.length%2?tot[(tot.length-1)/2]:(tot[tot.length/2-1]+tot[tot.length/2])/2):0,fixSum=R.reduce((s,r)=>s+r.last,0),fixCard=R.filter(r=>r.card).reduce((s,r)=>s+r.last,0);
  return{R,med,fixSum,fixCard,variavel:Math.max(0,Math.round(med-fixSum)),bills:openBills().reduce((s,b)=>s+Number(b.total_amount),0)}}
function budgetTotal(b,PL){const t=b.fixSum+b.variavel;return PL.simMeta?Math.min(t,Number(PL.metaGasto)||metaGasto||5000):t}
function budgetHtml(b,PL){const meta=Number(PL.metaGasto)||(typeof metaGasto==='number'?metaGasto:5000),tot=b.fixSum+b.variavel;
  return `<article class="panel"><h3>🧾 De onde vem o gasto mensal</h3><p class="tiny muted">Tudo automático, a partir dos seus lançamentos: nada para digitar.</p>
  <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:8px 0"><input type="checkbox" id="bAuto" ${PL.gastoAuto?'checked':''}> Usar esta soma como gasto mensal do Plano (e a fatura aberta dos cartões como "faturas a pagar")</label>
  <div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:5px 0;border-bottom:1px solid var(--line,#0001)"><span><b>Contas fixas</b><br><small class="muted">último valor lançado de cada conta · ${b.R.length} contas, ${money(b.fixCard)} delas no cartão</small></span><strong>${money(b.fixSum)}</strong></div>
  <div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:5px 0;border-bottom:1px solid var(--line,#0001)"><span><b>Variável</b><br><small class="muted">mercado, combustível, farmácia, lazer: valor típico (mediana) dos últimos meses, sem impostos, eletrônicos, doações e extraordinários</small></span><strong>${money(b.variavel)}</strong></div>
  <div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:5px 0;border-bottom:1px solid var(--line,#0001)"><span><b>Cartões: soma das faturas abertas</b><br><small class="muted">sobe sozinha a cada compra antes do fechamento; entra no Plano como fatura a pagar agora</small></span><strong>${money(b.bills)}</strong></div>
  <p style="font-size:14px;margin-top:8px">Gasto mensal (sem parcelas e sem viagem): <b>${money(PL.simMeta?Math.min(tot,meta):tot)}</b></p>
  <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:6px 0"><input type="checkbox" id="bSim" ${PL.simMeta?'checked':''}> Simular a meta de ${money(meta)} por mês</label>
  <details><summary class="tiny muted">Ver as contas fixas</summary>${b.R.map(r=>`<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:3px 0"><span>${esc(r.name)}${r.card?' · cartão':''}</span><strong>${money(r.last)}</strong></div>`).join('')}</details>
  <p class="tiny muted">As parcelas dos cartões ficam separadas no Plano, cada uma até o seu último mês. Contas que deixam de aparecer saem da lista sozinhas.</p></article>`}

/* ===== v108: avisa quando o banco passa a enviar um investimento que já foi lançado à mão (evita contar duas vezes) ===== */
function manualInvAlerts(){const L=[],man=investments.filter(i=>String(i.external_id||'').startsWith('manual:'));
  for(const m of man){const inst=String(m.institution||'').toLowerCase();if(!inst)continue;
    const real=investments.filter(i=>!String(i.external_id||'').startsWith('manual:')&&String(i.institution||i.name||'').toLowerCase().includes(inst)&&Number(i.balance)>0&&/cdb|objetivo/i.test(String(i.name||'')+String(i.subtype||'')));
    if(real.length)L.push({lvl:'bad',t:`⚠ O <b>${esc(m.institution)}</b> passou a enviar ${real.length>1?'investimentos':'um investimento'} (${real.map(r=>esc(String(r.name).slice(0,30))+' '+money(r.balance)).join(', ')}) e existe um item lançado à mão: <b>${esc(m.name)}</b> (${money(m.balance)}). Pode estar contado duas vezes. Peça para eu remover o item manual.`})}
  return L}
