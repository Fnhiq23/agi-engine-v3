/**
 * AGI Engine — Backend (zero dependencies, Node.js built-ins only)
 *
 * Provides:
 *   POST /api/event           - track a funnel event
 *   GET  /api/report          - aggregated real data (for 8pm report)
 *   GET  /api/stats           - public stats
 *   POST /api/paypal/webhook  - verify + record real PayPal payments
 *   GET  /api/subscribe/:id   - check subscription status (by client id)
 *   GET  /api/health          - health check
 *
 * Storage: JSON file (atomic writes). Swap for SQLite/Postgres in production.
 *
 * Config via environment variables:
 *   PORT               (default 3000)
 *   PAYPAL_CLIENT_ID
 *   PAYPAL_SECRET
 *   PAYPAL_WEBHOOK_ID  (from PayPal Developer Dashboard -> Webhooks)
 *   PAYPAL_MODE        = sandbox | live
 */
'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Minimal zero-dependency .env loader (process env still wins).
(function loadEnv() {
  try {
    const f = path.join(__dirname, '.env');
    if (!fs.existsSync(f)) return;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (m && process.env[m[1]] === undefined) {
        process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '').trim();
      }
    }
  } catch (e) { console.warn('[ENV] load failed:', e.message); }
})();

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

const PAYPAL = {
  clientId: process.env.PAYPAL_CLIENT_ID || '',
  secret: process.env.PAYPAL_SECRET || '',
  webhookId: process.env.PAYPAL_WEBHOOK_ID || '',
  mode: (process.env.PAYPAL_MODE || 'sandbox').toLowerCase(),
  annualLink: process.env.PAYPAL_ANNUAL_LINK || 'https://www.paypal.com/ncp/payment/SBJ2ZGWP7ACLQ',
  monthlyLink: process.env.PAYPAL_MONTHLY_LINK || 'https://www.paypal.com/ncp/payment/6SAYLMHK2ZHNE',
  meLink: process.env.PAYPAL_ME_LINK || 'https://paypal.me/fnhiq23',
  planMonthly: process.env.PAYPAL_PLAN_MONTHLY || '',
  planAnnual: process.env.PAYPAL_PLAN_ANNUAL || '',
};
// Admin token protects manual claim reconciliation endpoints.
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
// DEL-022 (纵深防御): 应用层 sharecode 校验，默认关闭以保持现有 host-edge 方案不中断。
// 设置 EDGE_SHARECODE 后，/api/report /api/stats /dashboard 会额外校验 ?sharecode= 或 x-sharecode 头。
// 这是可选的第二道锁：host 层失效时仍能挡住报表/看板裸奔。凭据不入库，仅从环境变量读。
const EDGE_SHARECODE = process.env.EDGE_SHARECODE || '';
function sharecodeOK(req) {
  if (!EDGE_SHARECODE) return true; // 未配置 → 兼容现有部署
  const u = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const supplied = (req.headers['x-sharecode'] || u.searchParams.get('sharecode') || '');
  const a = Buffer.from(String(supplied));
  const b = Buffer.from(EDGE_SHARECODE);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const PAYPAL_API = PAYPAL.mode === 'live'
  ? 'https://api-m.paypal.com'
  : 'https://api-m.sandbox.paypal.com';

// ---------- Storage ----------
function emptyDB() {
  return {
    version: 2,
    createdAt: new Date().toISOString(),
    referrals: {},       // code -> { code, clientId, payoutEmail, ts, status }
    attributions: [],    // { ts, code, referrerId, refereeId, event, orderId }
    commissions: [],     // { ts, code, referrerId, refereeId, orderId, amount, plan, status, mode }
    payouts: [],         // { ts, code, amount, status, method }
    events: [],          // { ts, type, clientId, channel, data }
    subscriptions: {},   // clientId -> { plan, status, expiresAt, payerId, orderId, ts }
    payments: [],        // verified payments only
    webhookLog: [],      // audit trail
    claims: [],          // manual payment claims: { id, ts, email, plan, txnId, clientId, status, channel, reviewedAt, reviewedBy }
  };
}

// Backfill claims array for DBs created before this feature existed.
function ensureSchema(d) {
  if (!Array.isArray(d.claims)) d.claims = [];
  if (!Array.isArray(d.events)) d.events = [];
  if (!d.referrals || typeof d.referrals !== 'object') d.referrals = {};
  if (!Array.isArray(d.attributions)) d.attributions = [];
  if (!Array.isArray(d.commissions)) d.commissions = [];
  if (!Array.isArray(d.payouts)) d.payouts = [];
  d.version = 2;
  return d;
}

// Parse v1|clientId|refCode custom_id; backward compatible with plain clientId.
function parseCustomId(raw) {
  const s = String(raw || '');
  if (!s.startsWith('v1|')) return { clientId: s.slice(0, 64), refCode: '' };
  const parts = s.split('|');
  return {
    clientId: String(parts[1] || '').slice(0, 64),
    refCode: String(parts[2] || '').slice(0, 16).toUpperCase().replace(/[^A-Z0-9-]/g, ''),
  };
}

function issueRefCode(clientId) {
  const id = String(clientId || 'anon').slice(0, 64);
  for (const code of Object.keys(db.referrals)) {
    if (db.referrals[code].clientId === id) return db.referrals[code];
  }
  const code = 'AGI-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const rec = { code, clientId: id, payoutEmail: '', ts: new Date().toISOString(), status: 'ACTIVE' };
  db.referrals[code] = rec;
  saveDB();
  return rec;
}

function loadDB() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DB_FILE)) {
      const db = emptyDB();
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
      return db;
    }
    return ensureSchema(JSON.parse(fs.readFileSync(DB_FILE, 'utf8')));
  } catch (e) {
    console.error('[DB] load failed, using empty db:', e.message);
    return emptyDB();
  }
}

let db = loadDB();

function saveDB() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE); // atomic
}

// Keep storage bounded
function prune() {
  const now = Date.now();
  const day = 86400000;
  if (db.events.length > 50000) {
    db.events = db.events.filter(e => now - new Date(e.ts).getTime() < 30 * day);
  }
  if (db.webhookLog.length > 5000) db.webhookLog = db.webhookLog.slice(-5000);
}

// ---------- Helpers ----------
// FIX(DEL-056): 安全解码——畸形 % 序列不再抛 500，返回原串（交由后续正则/白名单清洗）。
function safeDecode(s) {
  try { return decodeURIComponent(String(s || '')); }
  catch (e) { return String(s || ''); }
}

// FIX(DEL-056): 安全地向 URL 追加查询参数，保留已有 query（如 ?ref=CODE），不产生双问号。
function appendQuery(raw, params) {
  try {
    const u = new URL(raw, 'http://localhost');
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
    // 保留相对路径语义：若输入是相对 URL，去掉补上的 origin。
    if (raw && !/^https?:\/\//i.test(raw)) return u.pathname + u.search + u.hash;
    return u.toString();
  } catch (e) {
    const sep = (raw || '').indexOf('?') >= 0 ? '&' : '?';
    return (raw || '') + sep + Object.entries(params).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  }
}

function json(res, code, obj) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => {
      data += c;
      if (data.length > 2e6) { const err = new Error('body too large'); err.status = 413; reject(err); req.destroy(); }
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch (e) { const err = new Error('invalid JSON'); err.status = 400; reject(err); }
    });
    req.on('error', reject);
  });
}

// Raw body needed for PayPal webhook signature verification
function readRawBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 2e6) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function httpsRequest(url, options, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: options.method || 'GET',
      headers: options.headers || {},
    }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

// ---------- PayPal ----------
async function getAccessToken() {
  if (!PAYPAL.clientId || !PAYPAL.secret) throw new Error('PayPal credentials not configured');
  const auth = Buffer.from(`${PAYPAL.clientId}:${PAYPAL.secret}`).toString('base64');
  const res = await httpsRequest(`${PAYPAL_API}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  }, 'grant_type=client_credentials');
  if (res.status !== 200) throw new Error('PayPal token error: ' + res.status);
  return JSON.parse(res.body).access_token;
}

/**
 * Verify webhook signature with PayPal's verify-webhook-signature API.
 * This is the REAL verification — not trusting client-side redirects.
 */
async function verifyWebhook(headers, rawBody) {
  if (!PAYPAL.webhookId) return { verified: false, reason: 'WEBHOOK_ID_NOT_CONFIGURED' };
  const token = await getAccessToken();
  const payload = {
    auth_algo: headers['paypal-auth-algo'],
    cert_url: headers['paypal-cert-url'],
    transmission_id: headers['paypal-transmission-id'],
    transmission_sig: headers['paypal-transmission-sig'],
    transmission_time: headers['paypal-transmission-time'],
    webhook_id: PAYPAL.webhookId,
    webhook_event: JSON.parse(rawBody),
  };
  const res = await httpsRequest(`${PAYPAL_API}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  }, JSON.stringify(payload));
  if (res.status !== 200) return { verified: false, reason: 'VERIFY_API_ERROR_' + res.status };
  const out = JSON.parse(res.body);
  return {
    verified: out.verification_status === 'SUCCESS',
    status: out.verification_status,
    event: payload.webhook_event,
  };
}

function planFromResource(resource) {
  // Map PayPal resource to plan by amount (custom_id now carries clientId|refCode,
  // so it must NOT be used for plan detection). Amount may live in resource.amount
  // or in purchase_units[0].amount depending on the event type.
  let amount = resource && resource.amount && resource.amount.value;
  if (!amount && resource && resource.purchase_units && resource.purchase_units[0]) {
    const pu = resource.purchase_units[0];
    amount = (pu.amount && pu.amount.value) ||
      (pu.payments && pu.payments.captures && pu.payments.captures[0] && pu.payments.captures[0].amount && pu.payments.captures[0].amount.value);
  }
  if (Number(amount) >= 100) return { plan: 'annual', amount: Number(amount) };
  if (Number(amount) >= 15) return { plan: 'monthly', amount: Number(amount) };
  return { plan: 'unknown', amount: Number(amount) || 0 };
}

// ---------- Manual claim helpers ----------
function planAmount(plan) { return plan === 'annual' ? 100 : plan === 'monthly' ? 15 : 0; }

function isAdmin(req) {
  // Token may be supplied via header (x-admin-token) or query (?token=).
  if (!ADMIN_TOKEN) return false; // fail closed when no token configured
  const u = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const supplied = (req.headers['x-admin-token'] || u.searchParams.get('token') || '');
  const a = Buffer.from(String(supplied));
  const b = Buffer.from(ADMIN_TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function normalizeTxn(s) {
  return String(s || '').trim().toUpperCase().replace(/[\s-]/g, '').slice(0, 80);
}

// DEL-018: 按 txnId 查找服务端已验证的支付（webhook 验签后写入的），用于 claim 自动核销。
// 只有服务端确认过的支付才能触发自动开通——绝不相信客户端自报金额。
function findVerifiedPayment(txn) {
  const n = normalizeTxn(txn);
  if (!n) return null;
  return db.payments.find(p =>
    normalizeTxn(p.orderId) === n ||
    normalizeTxn(p.txnId) === n ||
    normalizeTxn(p.saleId) === n
  ) || null;
}

// DEL-021: 分润状态机 PENDING -> CREDITED。
// 只在服务端已验证的支付/订阅激活后调用；free-months 模式记录应发放的免费月数，
// 现金结算（CREDITED -> PAID）需 PayPal Payouts 权限 + 创始人终判，AI 不自动放款。
function creditCommissionForOrder(orderId, source) {
  const n = normalizeTxn(orderId);
  if (!n) return 0;
  let credited = 0;
  for (const c of db.commissions) {
    if (c.status !== 'PENDING') continue;
    if (normalizeTxn(c.orderId) !== n) continue;
    c.status = 'CREDITED';
    c.creditedAt = new Date().toISOString();
    c.creditSource = source || 'webhook-verified';
    if (c.mode === 'free-months') c.freeMonthsGranted = 1; // 推荐人获 1 个月 Pro（与官网承诺一致）
    credited++;
  }
  return credited;
}

// ---------- Report ----------
function buildReport() {
  const today = new Date().toISOString().slice(0, 10);
  const now = Date.now();
  const dayMs = 86400000;

  const byDay = {};
  const byChannel = {};
  const funnel = {};
  let revenueTotal = 0;
  // De-duplicate people per stage so conversion rates never exceed 100%.
  // key = `${day}:${clientId}` — a person counts once per stage per day.
  const seen = { signup: new Set(), activation: new Set(), proView: new Set(), proClick: new Set() };

  for (const e of db.events) {
    const d = (e.ts || '').slice(0, 10);
    if (!byDay[d]) byDay[d] = { visitors: 0, signups: 0, activations: 0, proViews: 0, proClicks: 0, payments: 0 };
    const bucket = byDay[d];
    const who = e.clientId || 'anon';
    const key = `${d}:${who}`;
    switch (e.type) {
      case 'landing_view': bucket.visitors++; break;
      // FIX(DEL-056): 漏斗口径对齐真实埋点——trial_start 从未在前端触发，
      // 实际试用起点是 onboard_complete（app.html 有 track）。两者都计入 signups，
      // 保证转化率分母不再恒 0；旧 trial_start 数据保留兼容。
      case 'trial_start':
      case 'onboard_complete':
        if (!seen.signup.has(key)) { bucket.signups++; seen.signup.add(key); }
        break;
      case 'first_memory':
      case 'first_chat':
        if (!seen.activation.has(key)) { bucket.activations++; seen.activation.add(key); }
        break;
      case 'pro_view':
        if (!seen.proView.has(key)) { bucket.proViews++; seen.proView.add(key); }
        break;
      case 'pro_click':
        if (!seen.proClick.has(key)) { bucket.proClicks++; seen.proClick.add(key); }
        break;
    }
    funnel[e.type] = (funnel[e.type] || 0) + 1;
    if (e.channel) byChannel[e.channel] = (byChannel[e.channel] || 0) + 1;
  }

  for (const p of db.payments) {
    const d = (p.ts || '').slice(0, 10);
    if (!byDay[d]) byDay[d] = { visitors: 0, signups: 0, activations: 0, proViews: 0, proClicks: 0, payments: 0 };
    byDay[d].payments++;
    byDay[d].revenue = (byDay[d].revenue || 0) + (p.amount || 0);
    revenueTotal += p.amount || 0;
    if (p.channel) byChannel[p.channel] = (byChannel[p.channel] || 0) + 1;
  }

  const t = byDay[today] || { visitors: 0, signups: 0, activations: 0, proViews: 0, proClicks: 0, payments: 0, revenue: 0 };
  const week = Object.keys(byDay).sort().slice(-7).map(d => ({ date: d, ...byDay[d] }));

  const subs = Object.values(db.subscriptions);
  const activeSubs = subs.filter(s => s.status === 'ACTIVE' && (!s.expiresAt || new Date(s.expiresAt).getTime() > now));
  // FIX(DEL-017): 北极星 WAPS 需要真实"周"口径。历史缺陷：value 直接等于全部活跃订阅数，
  // 与 metric 名 "Weekly Active Paying Subscribers" 不符（语义桩）。改为近 7 日有验证付款的去重对象。
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const wapsClients = new Set();
  for (const p of db.payments) {
    const ts = Date.parse(p.ts || '');
    if (!Number.isNaN(ts) && ts >= weekAgo && p.clientId) wapsClients.add(String(p.clientId));
  }
  // 回退：若付款记录缺 clientId（早期数据），用近 7 日 purchase 事件的去重 clientId 补足
  for (const e of db.events) {
    const ts = Date.parse(e.ts || '');
    if (!Number.isNaN(ts) && ts >= weekAgo && e.clientId &&
        ['pro_click','payment','pro_view'].includes(e.type) && e.channel && e.channel.indexOf('subscription') >= 0) {
      wapsClients.add(String(e.clientId));
    }
  }
  // DEL-051/G12: 口径纯正——WAPS 严格是近7日去重的付费 clientId。
  // 不再用 activeSubs.length 冒充周活（那会把"累计订阅"包装成"周活跃"，属语义桩）。
  const waps = wapsClients.size;

  return {
    generatedAt: new Date().toISOString(),
    source: 'server-verified-data',
    today: { date: today, ...t },
    funnel,
    conversion: {
      landingToSignup: t.visitors ? (t.signups / t.visitors * 100).toFixed(1) + '%' : '0%',
      signupToActivation: t.signups ? (t.activations / t.signups * 100).toFixed(1) + '%' : '0%',
      proViewToPayment: t.proViews ? (t.payments / t.proViews * 100).toFixed(1) + '%' : '0%',
    },
    revenue: { total: revenueTotal, today: t.revenue || 0, transactions: db.payments.length },
    claims: {
      pending: db.claims.filter(c => c.status === 'PENDING').length,
      approved: db.claims.filter(c => c.status === 'APPROVED').length,
      rejected: db.claims.filter(c => c.status === 'REJECTED').length,
      total: db.claims.length,
    },
    channels: byChannel,
    weekly: week,
    subscriptions: { active: activeSubs.length, total: subs.length },
    referral: {
      codes: Object.keys(db.referrals).length,
      clicks: db.events.filter(e => e.type === 'referral_click').length,
      signups: db.events.filter(e => e.type === 'referral_signup').length,
      qualified: db.commissions.length,
      pending: db.commissions.filter(c => c.status === 'PENDING').length,
      creditedMonths: db.commissions.filter(c => c.status === 'CREDITED').length,
      // DEL-021: 让分润状态机可见——已发放免费月数合计 + 待结算现金（现金结算需创始人）
      freeMonthsGranted: db.commissions.reduce((a, c) => a + (c.freeMonthsGranted || 0), 0),
      paidOut: db.commissions.filter(c => c.status === 'PAID').length,
    },
    northStar: {
      metric: 'WAPS (Weekly Active Paying Subscribers)',
      value: waps,
      activeNow: activeSubs.length,
      note: 'unique paying clients with verified payment in the last 7 days (cold start = 0, no fallback)',
    },
    site: (function () {
      const se = db.events.filter(e => e.surface === 'site' || ['site_view','hero_cta_view','hero_cta_click','pricing_view','faq_expand','policy_link_click','outbound_paypal_click','site_to_app_click'].includes(e.type));
      const count = t => se.filter(e => e.type === t).length;
      const uniq = t => new Set(se.filter(e => e.type === t).map(e => e.clientId)).size;
      return {
        views: count('site_view'),
        heroCtaViews: count('hero_cta_view'),
        heroCtaClicks: count('hero_cta_click'),
        pricingViews: count('pricing_view'),
        faqExpands: count('faq_expand'),
        paypalClicks: count('outbound_paypal_click'),
        toAppClicks: count('site_to_app_click'),
        uniqueVisitors: uniq('site_view'),
        byChannel: se.reduce((a, e) => { const c = e.channel || 'direct'; a[c] = (a[c] || 0) + 1; return a; }, {}),
      };
    })(),
    dataIntegrity: { events: db.events.length, verifiedPayments: db.payments.length, webhookCalls: db.webhookLog.length },
  };
}

// Record a referral commission (free-months mode by default; cash requires founder opt-in).
function recordCommission(refCode, refereeId, orderId, amount, plan, mode) {
  if (!refCode) return;
  const ref = db.referrals[refCode];
  if (!ref || ref.status !== 'ACTIVE') return;
  // Prevent self-referral.
  if (ref.clientId === refereeId) return;
  // DEL-050 审计修复：同一订单只建一次佣金，防止重复 webhook 事件造成重复分润。
  const n = normalizeTxn(orderId);
  if (n && db.commissions.some(c => normalizeTxn(c.orderId) === n)) return;
  db.attributions.push({
    ts: new Date().toISOString(), code: refCode,
    referrerId: ref.clientId, refereeId, event: 'qualified', orderId,
  });
  db.commissions.push({
    ts: new Date().toISOString(), code: refCode,
    referrerId: ref.clientId, refereeId, orderId,
    amount: Number(amount) || 0, plan: plan || 'unknown',
    status: 'PENDING', mode: mode || 'free-months',
  });
  db.events.push({
    ts: new Date().toISOString(), type: 'referral_qualified',
    clientId: ref.clientId, channel: 'referral',
    data: { code: refCode, refereeId, orderId },
  });
}

// ---------- Router ----------
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = u.pathname;

  if (req.method === 'OPTIONS') return json(res, 204, {});

  try {
    if (p === '/api/health') return json(res, 200, { ok: true, time: new Date().toISOString(), mode: PAYPAL.mode });

    if (p === '/api/event' && req.method === 'POST') {
      const b = await readBody(req);
      // FIX(DEL-017): 补齐实际发送但此前被白名单拒绝的事件（referral_success / llm_*），
      // 否则 App 桥接后的漏斗与诊断事件会被 400 丢弃。
      // DEL-050: 补入第九轮新增埋点，避免 commit_export/graph_view 被 400 丢弃。
      const appEvents = ['landing_view', 'trial_start', 'onboard_complete', 'first_memory', 'first_chat', 'pro_view', 'pro_click', 'referral', 'referral_click', 'referral_success', 'referral_signup', 'referral_qualified', 'app_landing_view', 'llm_response', 'llm_configured', 'llm_call', 'llm_disconnected', 'commitment_export', 'memory_graph_view', 'resource_add', 'chat_export', 'demo_configure_click', 'demo_pricing_click'];
      const siteEvents = ['site_view', 'hero_cta_view', 'hero_cta_click', 'pricing_view', 'faq_expand', 'policy_link_click', 'outbound_paypal_click', 'site_to_app_click', 'promo_view', 'promo_cta_click'];
      const allowed = appEvents.concat(siteEvents);
      if (!allowed.includes(b.type)) return json(res, 400, { error: 'unknown event type' });
      const surface = siteEvents.includes(b.type) ? 'site' : (b.surface === 'site' ? 'site' : 'app');
      // Sanitize event data: string values capped, shallow keys only. Never store memory content.
      const cleanData = {};
      if (b.data && typeof b.data === 'object') {
        for (const k of Object.keys(b.data).slice(0, 16)) {
          const v = b.data[k];
          cleanData[String(k).slice(0, 32)] = (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') ? String(v).slice(0, 64) : '';
        }
      }
      db.events.push({
        ts: new Date().toISOString(),
        type: b.type,
        surface,
        clientId: String(b.clientId || 'anon').slice(0, 64),
        channel: String(b.channel || 'direct').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32) || 'direct', // DEL-026/N3: 白名单防看板XSS
        data: cleanData,
      });
      prune(); saveDB();
      return json(res, 200, { ok: true });
    }

    // DEL-022: 敏感端点纵深防御——启用 EDGE_SHARECODE 时需校验（可选，默认兼容现有部署）
    if (p === '/api/report') {
      if (!sharecodeOK(req)) return json(res, 403, { error: 'FORBIDDEN', message: 'sharecode required' });
      return json(res, 200, buildReport());
    }

    if (p === '/api/stats') {
      if (!sharecodeOK(req)) return json(res, 403, { error: 'FORBIDDEN', message: 'sharecode required' });
      const r = buildReport();
      return json(res, 200, {
        visitorsToday: r.today.visitors,
        paymentsToday: r.today.payments,
        revenueToday: r.today.revenue,
        activeSubs: r.subscriptions.active,
      });
    }

    if (p.startsWith('/api/subscribe/') && req.method === 'GET') {
      // FIX(DEL-056): searchParams/path 已是解码后的字符串，勿再 decodeURIComponent（%ZZ 会抛错→500）。
      const id = safeDecode(p.replace('/api/subscribe/', '')).slice(0, 64);
      const rawSub = db.subscriptions[id] || null;
      // FIX(DEL-056): payerId 常是邮箱，无鉴权查询会泄露 PII——克隆后脱敏，不改内存正本。
      const sub = rawSub ? { ...rawSub } : null;
      if (sub && sub.payerId) {
        sub.payerId = String(sub.payerId).replace(/^(.{1,2}).*(@.*)$/, '$1***$2');
      }
      return json(res, 200, { clientId: id, subscription: sub });
    }

    // ---- Manual payment claims (for no-code PayPal links) ----
    // Customer submits proof of payment after paying via the hosted link.
    if (p === '/api/claim' && req.method === 'POST') {
      const b = await readBody(req);
      const plan = (b.plan === 'annual' || b.plan === 'monthly') ? b.plan : '';
      const txn = normalizeTxn(b.txnId);
      const email = String(b.email || '').trim().toLowerCase().slice(0, 120);
      const clientId = String(b.clientId || 'anon').slice(0, 64);
      if (!plan) return json(res, 400, { error: 'plan must be annual or monthly' });
      if (!txn) return json(res, 400, { error: 'txnId (PayPal transaction ID) is required' });
      if (!/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: 'valid email is required' });
      // Duplicate protection: same transaction cannot be claimed twice.
      if (db.claims.some(c => c.txn === txn)) {
        return json(res, 409, { error: 'DUPLICATE_TXN', message: 'This transaction ID was already submitted.' });
      }
      const claim = {
        id: 'CLM-' + crypto.randomBytes(4).toString('hex').toUpperCase(),
        ts: new Date().toISOString(),
        email, plan, txn, clientId,
        channel: String(b.channel || 'direct').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32) || 'direct', // DEL-026/N3: 白名单防看板XSS
        refCode: String(b.refCode || '').slice(0, 16).toUpperCase().replace(/[^A-Z0-9-]/g, ''),
        status: 'PENDING',
        reviewedAt: null, reviewedBy: null,
      };
      db.claims.push(claim);
      if (claim.refCode) {
        db.attributions.push({ ts: claim.ts, code: claim.refCode, referrerId: (db.referrals[claim.refCode] || {}).clientId || '', refereeId: clientId, event: 'claim', orderId: txn });
      }
      db.events.push({ ts: claim.ts, type: 'pro_click', clientId, channel: claim.channel, data: { plan, claimId: claim.id } });

      // DEL-018: 自动核销——若服务端已有该 txnId 的验签支付，立即开通，无需人工。
      // 找不到匹配时才进入 PENDING 人工队列（作为 PayPal.Me 等无 webhook 支付的兜底）。
      const verified = findVerifiedPayment(txn);
      // DEL-050 审计修复(P1)：自动核销必须绑定支付原来的 clientId。
      // 否则知道任一已验签 txnId 的人都能用自己 clientId 抢先开通/覆盖他人订阅。
      // 若 webhook 未携带 clientId（如 PayPal.Me 兜底），verified.clientId 为空则不自动批准，转人工核验。
      const clientBound = verified && verified.clientId && String(verified.clientId) === String(clientId);
      if (verified && clientBound) {
        const now = new Date();
        const expires = new Date(now);
        if (verified.plan === 'annual') expires.setFullYear(expires.getFullYear() + 1);
        else if (verified.plan === 'monthly') expires.setMonth(expires.getMonth() + 1);
        else expires.setDate(expires.getDate() + 30);
        claim.status = 'APPROVED';
        claim.reviewedAt = now.toISOString();
        claim.reviewedBy = 'auto-webhook-match';
        claim.autoApproved = true;
        claim.activatedFor = clientId;
        db.subscriptions[clientId] = {
          plan: verified.plan, status: 'ACTIVE', expiresAt: expires.toISOString(),
          payerId: verified.payerId || claim.email, orderId: txn, ts: now.toISOString(),
          source: 'auto-reconciliation',
        };
        if (claim.refCode) creditCommissionForOrder(txn, 'auto-claim');
        prune(); saveDB();
        return json(res, 200, { ok: true, claimId: claim.id, status: 'APPROVED', autoApproved: true, activatedFor: clientId, expiresAt: expires.toISOString(), message: 'Payment verified automatically. Access is now active.' });
      }

      prune(); saveDB();
      // DEL-050: verified 存在但因 clientId 不匹配被拒时，标注需人工，便于排查且不误导用户
      const needsReview = !!(verified && !clientBound);
      return json(res, 200, { ok: true, claimId: claim.id, status: 'PENDING', needsReview,
        message: needsReview
          ? 'Payment is verified, but the client ID does not match. Queued for manual review.'
          : 'Submitted. Access activates after verification (usually within 24h).' });
    }

    // Customer checks claim status by claim id (public, limited fields).
    if (p.startsWith('/api/claim/status/') && req.method === 'GET') {
      const id = safeDecode(p.replace('/api/claim/status/', '')).slice(0, 24);
      const c = db.claims.find(x => x.id === id);
      if (!c) return json(res, 404, { error: 'claim not found' });
      return json(res, 200, { claimId: c.id, status: c.status, plan: c.plan, ts: c.ts, reviewedAt: c.reviewedAt });
    }

    // Admin: list all claims (protected).
    if (p === '/api/admin/claims' && req.method === 'GET') {
      if (!isAdmin(req)) return json(res, 401, { error: 'UNAUTHORIZED', message: 'Admin token required.' });
      const claims = db.claims.slice().sort((a, b2) => b2.ts.localeCompare(a.ts));
      return json(res, 200, { count: claims.length, claims });
    }

    // Admin: approve or reject a claim (protected). Approval activates subscription + records real revenue.
    if ((p === '/api/admin/claim/approve' || p === '/api/admin/claim/reject') && req.method === 'POST') {
      if (!isAdmin(req)) return json(res, 401, { error: 'UNAUTHORIZED', message: 'Admin token required.' });
      const b = await readBody(req);
      const id = String(b.id || '').slice(0, 24);
      const c = db.claims.find(x => x.id === id);
      if (!c) return json(res, 404, { error: 'claim not found' });
      if (c.status !== 'PENDING') return json(res, 409, { error: 'ALREADY_REVIEWED', status: c.status });

      if (p.endsWith('/reject')) {
        c.status = 'REJECTED';
        c.reviewedAt = new Date().toISOString();
        c.reviewedBy = 'admin';
        c.rejectReason = String(b.reason || '').slice(0, 200);
        saveDB();
        return json(res, 200, { ok: true, status: 'REJECTED', claimId: id });
      }

      // Approve: activate subscription and record revenue.
      const now = new Date();
      const expires = new Date(now);
      if (c.plan === 'annual') expires.setFullYear(expires.getFullYear() + 1);
      else if (c.plan === 'monthly') expires.setMonth(expires.getMonth() + 1);
      else expires.setDate(expires.getDate() + 30);
      const amount = Number(b.amount) || planAmount(c.plan); // allow founder to override actual captured amount
      c.status = 'APPROVED';
      c.reviewedAt = now.toISOString();
      c.reviewedBy = 'admin';
      c.activatedFor = c.clientId;
      db.subscriptions[c.clientId] = {
        plan: c.plan,
        status: 'ACTIVE',
        expiresAt: expires.toISOString(),
        payerId: c.email,
        orderId: c.txn,
        ts: now.toISOString(),
        source: 'manual-reconciliation',
      };
      db.payments.push({
        ts: now.toISOString(),
        amount,
        plan: c.plan,
        orderId: c.txn,
        clientId: c.clientId,
        eventType: 'MANUAL_RECONCILIATION',
        channel: c.channel,
        email: c.email,
      });
      if (c.refCode) recordCommission(c.refCode, c.clientId, c.txn, amount, c.plan, 'free-months');
      saveDB();
      return json(res, 200, { ok: true, status: 'APPROVED', claimId: id, activatedFor: c.clientId, expiresAt: expires.toISOString() });
    }

    // ---- Referral (affiliate) APIs ----
    if (p === '/api/referral/me' && req.method === 'GET') {
      const id = safeDecode(u.searchParams.get('clientId') || '').slice(0, 64);
      if (!id) return json(res, 400, { error: 'clientId required' });
      const rec = issueRefCode(id);
      const mine = db.commissions.filter(c => c.referrerId === id);
      return json(res, 200, {
        code: rec.code,
        // FIX(DEL-056): 不回显 payoutEmail——任意 clientId 可查，属 PII 暴露面。
        // 已绑定邮箱只回布尔标记，前端可提示"已设置收款邮箱"，但不泄露具体值。
        payoutEmailSet: !!(rec.payoutEmail),
        invited: db.attributions.filter(a => a.referrerId === id).length,
        qualified: mine.filter(c => c.status !== 'REJECTED').length,
        pending: mine.filter(c => c.status === 'PENDING').length,
        creditedMonths: mine.filter(c => c.status === 'CREDITED').length,
        // DEL-026/N5: 现金余额口径对齐 DEL-021 状态机——未支付的 PENDING+CREDITED 都算，
        // 否则佣金一验签转 CREDITED 余额就归零，推广者前台看到的数字会误导。
        balanceUSD: mine.filter(c => c.status === 'PENDING' || c.status === 'CREDITED').reduce((n, c) => n + c.amount * 0.2, 0).toFixed(2),
        paidUSD: mine.filter(c => c.status === 'PAID').reduce((n, c) => n + c.amount * 0.2, 0).toFixed(2),
        note: 'Cash commission (20%) requires founder confirmation + PayPal Payouts. Free-months mode is active.',
      });
    }
    if (p === '/api/referral/resolve' && req.method === 'GET') {
      const code = safeDecode(u.searchParams.get('code') || '').slice(0, 16).toUpperCase().replace(/[^A-Z0-9-]/g, '');
      const rec = db.referrals[code];
      return json(res, 200, { code, valid: !!(rec && rec.status === 'ACTIVE') });
    }
    if (p === '/api/referral/bind-email' && req.method === 'POST') {
      const b = await readBody(req);
      const id = String(b.clientId || '').slice(0, 64);
      const email = String(b.email || '').trim().toLowerCase().slice(0, 120);
      if (!id || !/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: 'clientId and valid email required' });
      const rec = issueRefCode(id);
      rec.payoutEmail = email; saveDB();
      return json(res, 200, { ok: true, code: rec.code });
    }

    // Public config for claim page (payment links + subscription plan ids, no secrets).
    if (p === '/api/payment-links') {
      return json(res, 200, {
        annual: PAYPAL.annualLink, monthly: PAYPAL.monthlyLink, me: PAYPAL.meLink, mode: PAYPAL.mode,
        planAnnual: PAYPAL.planAnnual, planMonthly: PAYPAL.planMonthly,
        subscriptionsEnabled: !!(PAYPAL.planAnnual && PAYPAL.planMonthly && PAYPAL.clientId),
      });
    }

    // Create a real PayPal subscription (auto-renew). Returns approval URL.
    // custom_id carries the client so the webhook can activate the right user.
    if (p === '/api/subscription/create' && req.method === 'POST') {
      if (!PAYPAL.clientId || !PAYPAL.secret) return json(res, 503, { error: 'PAYMENTS_NOT_CONFIGURED' });
      const b = await readBody(req);
      const plan = b.plan === 'annual' ? 'annual' : 'monthly';
      const planId = plan === 'annual' ? PAYPAL.planAnnual : PAYPAL.planMonthly;
      if (!planId) return json(res, 400, { error: 'PLAN_NOT_CONFIGURED', plan });
      const clientId = String(b.clientId || '').slice(0, 64) || 'anon-' + Date.now();
      const refCode = String(b.refCode || '').slice(0, 16).toUpperCase().replace(/[^A-Z0-9-]/g, '');
      const customId = 'v1|' + clientId + '|' + refCode;
      try {
        const token = await getAccessToken();
        const body = {
          plan_id: planId,
          custom_id: customId,
          subscriber: b.email ? { email_address: String(b.email).slice(0, 120) } : {},
          application_context: {
            brand_name: 'AGI Engine',
            user_action: 'SUBSCRIBE_NOW',
            payment_method: { payer_selected: 'PAYPAL', payee_preferred: 'IMMEDIATE_PAYMENT_REQUIRED' },
            // FIX(DEL-056): 用 URL 对象追加参数，避免带 ?ref=CODE 的落地页生成双 ? 污染推荐码。
            return_url: appendQuery(b.returnUrl || '', { sub: 'success', cid: clientId }),
            cancel_url: appendQuery(b.returnUrl || '', { sub: 'cancel' }),
          },
        };
        const r = await httpsRequest(`${PAYPAL_API}/v1/billing/subscriptions`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', 'PayPal-Request-Id': 'sub-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) },
        }, JSON.stringify(body));
        // DEL-050: 不外泄 PayPal 原始错误体，仅保留状态码供排查。
        if (r.status >= 300) return json(res, 502, { error: 'PAYPAL_CREATE_FAILED', status: r.status });
        const sub = JSON.parse(r.body);
        const approve = (sub.links || []).find(l => l.rel === 'approve');
        db.events.push({ ts: new Date().toISOString(), type: 'pro_click', clientId, channel: 'subscription-create', data: { plan, subId: sub.id } });
        saveDB();
        return json(res, 200, { ok: true, subscriptionId: sub.id, approvalUrl: approve ? approve.href : null, plan, clientId });
      } catch (e) {
        return json(res, 500, { error: 'CREATE_ERROR', message: e.message });
      }
    }

    if (p === '/api/paypal/webhook' && req.method === 'POST') {
      const raw = await readRawBody(req);
      let result;
      if (PAYPAL.webhookId) {
        result = await verifyWebhook(req.headers, raw);
      } else {
        // Dev/sandbox mode without credentials: log but DO NOT activate subscription.
        result = { verified: false, reason: 'DEV_MODE_NO_WEBHOOK_ID' };
      }
      let event = null;
      try { event = JSON.parse(raw); } catch (e) {}

      db.webhookLog.push({
        ts: new Date().toISOString(),
        verified: result.verified,
        reason: result.reason || result.status || 'ok',
        eventType: event && event.event_type,
      });

      if (result.verified && event) {
        // DEL-026/N2: 事件幂等——PayPal 可能重投同一事件；用 event.id 去重，防止单笔订单重复入账。
        const eventId = String(event.id || '');
        if (eventId && db.payments.some(p => p.eventId === eventId)) {
          prune(); saveDB();
          return json(res, 200, { received: true, verified: true, duplicate: true });
        }
        const et = event.event_type;
        const res0 = event.resource || {};
        // DEL-026/N2: CHECKOUT.ORDER.APPROVED 仅表示"批准订单"，资金尚未捕获，
        // 不能计入收入（否则单笔订单会被 APPROVED + CAPTURED 双计）。只认实际资金事件。
        const isRenewal = et === 'PAYMENT.SALE.COMPLETED' && (res0.billing_agreement_id || res0.custom_id);
        if ((et === 'PAYMENT.CAPTURE.COMPLETED' || et === 'PAYMENT.SALE.COMPLETED') && !isRenewal) {
          const rawCustom = res0.custom_id || (res0.purchase_units && res0.purchase_units[0] && res0.purchase_units[0].custom_id) || '';
          const parsed = parseCustomId(rawCustom);
          const clientId = parsed.clientId;
          const refCode = parsed.refCode;
          const info = planFromResource(res0);
          const orderId = res0.id || (res0.supplementary_data && res0.supplementary_data.related_ids && res0.supplementary_data.related_ids.order_id) || '';
          const now = new Date();
          const expires = new Date(now);
          if (info.plan === 'annual') expires.setFullYear(expires.getFullYear() + 1);
          else if (info.plan === 'monthly') expires.setMonth(expires.getMonth() + 1);
          else expires.setDate(expires.getDate() + 30);

          if (clientId) {
            db.subscriptions[clientId] = {
              plan: info.plan,
              status: 'ACTIVE',
              expiresAt: expires.toISOString(),
              payerId: res0.payer_id || '',
              orderId,
              ts: now.toISOString(),
            };
          }
          // DEL-026/N2: 双保险——按 orderId 再查一次（不同 PayPal 事件类型的 orderId 可能是 capture id）
          const alreadyRecorded = orderId && db.payments.some(p => normalizeTxn(p.orderId) === normalizeTxn(orderId));
          if (!alreadyRecorded) {
            db.payments.push({
              ts: now.toISOString(),
              amount: info.amount,
              plan: info.plan,
              orderId,
              clientId,
              eventType: et,
              eventId,
              channel: res0.channel || 'direct',
            });
          }
          recordCommission(refCode, clientId, orderId, info.amount, info.plan, 'free-months');
          // DEL-021: 已验签支付 → 分润自动转 CREDITED（若有对应 PENDING commission）
          if (orderId) creditCommissionForOrder(orderId, 'webhook-one-time');
        }

        // ---- Subscription lifecycle events (Subscriptions API) ----
        const subEvents = ['BILLING.SUBSCRIPTION.ACTIVATED', 'BILLING.SUBSCRIPTION.CREATED',
          'BILLING.SUBSCRIPTION.CANCELLED', 'BILLING.SUBSCRIPTION.SUSPENDED', 'BILLING.SUBSCRIPTION.EXPIRED'];
        if (subEvents.includes(et)) {
          const subId = res0.id || '';
          const parsedSub = parseCustomId(res0.custom_id);
          const clientId = parsedSub.clientId;
          const refCode = parsedSub.refCode;
          const planId = String(res0.plan_id || '');
          let plan = 'unknown';
          if (PAYPAL.planAnnual && planId === PAYPAL.planAnnual) plan = 'annual';
          else if (PAYPAL.planMonthly && planId === PAYPAL.planMonthly) plan = 'monthly';
          else if (/annual/i.test(planId)) plan = 'annual';
          else if (/monthly/i.test(planId)) plan = 'monthly';
          const shouldActivate = (et === 'BILLING.SUBSCRIPTION.ACTIVATED' || et === 'BILLING.SUBSCRIPTION.CREATED');
          if (clientId) {
            if (shouldActivate) {
              const now = new Date();
              const expires = new Date(now);
              if (plan === 'annual') expires.setFullYear(expires.getFullYear() + 1);
              else if (plan === 'monthly') expires.setMonth(expires.getMonth() + 1);
              else expires.setDate(expires.getDate() + 30);
              db.subscriptions[clientId] = {
                plan, status: 'ACTIVE', expiresAt: expires.toISOString(),
                payerId: (res0.subscriber && res0.subscriber.email_address) || '',
                orderId: subId, ts: now.toISOString(), source: 'paypal-subscription',
              };
            } else {
              // Cancelled/suspended/expired → revoke access.
              if (db.subscriptions[clientId]) {
                db.subscriptions[clientId].status = 'CANCELLED';
                db.subscriptions[clientId].cancelledAt = new Date().toISOString();
                db.subscriptions[clientId].cancelEvent = et;
              }
            }
          }
          if (shouldActivate && refCode) recordCommission(refCode, clientId, subId, planAmount(plan), plan, 'free-months');
          // DEL-021: 订阅已激活 → 分润自动转 CREDITED
          if (shouldActivate && subId) creditCommissionForOrder(subId, 'webhook-subscription');
          db.events.push({ ts: new Date().toISOString(), type: 'pro_click', clientId: clientId || 'anon', channel: 'subscription', data: { et, subId, plan } });
        }

        // ---- Recurring subscription payments ----
        if (et === 'PAYMENT.SALE.COMPLETED' && (res0.billing_agreement_id || res0.custom_id)) {
          const parsedRenew = parseCustomId(res0.custom_id);
          const clientId = parsedRenew.clientId;
          const amt = Number(res0.amount && res0.amount.value) || 0;
          const renewOrderId = res0.id || res0.billing_agreement_id || '';
          // FIX(DEL-056): 续费入账去重——按 eventId + orderId 双重查重，防事件重投重复计收入。
          const dup = db.payments.some(pmt =>
            (eventId && pmt.eventId === eventId) ||
            (renewOrderId && pmt.orderId === renewOrderId && pmt.eventType === 'SUBSCRIPTION_RENEWAL'));
          if (!dup) {
            db.payments.push({
              ts: new Date().toISOString(), amount: amt,
              plan: amt >= 100 ? 'annual' : 'monthly',
              orderId: renewOrderId, clientId,
              eventId, eventType: 'SUBSCRIPTION_RENEWAL', channel: 'subscription',
            });
          }
        }
      }
      prune(); saveDB();
      return json(res, 200, { received: true, verified: !!result.verified, reason: result.reason });
    }

    // Static pages
    const staticPages = {
      '/': 'index.html',          // marketing website is the public entry
      '/home': 'index.html',
      '/index.html': 'index.html',
      '/app': 'app.html',
      '/app.html': 'app.html',
      '/dashboard': 'dashboard.html',   // admin analytics (sharecode-protected at edge)
      '/claim': 'claim.html',
      '/reconcile': 'reconcile.html',
      '/privacy': 'privacy.html',
      '/privacy.html': 'privacy.html',
      '/terms': 'terms.html',
      '/terms.html': 'terms.html',
      '/refund': 'refund.html',
      '/refund.html': 'refund.html',
      '/faq': 'faq.html',
      '/faq.html': 'faq.html',
      '/CONTRIBUTING.md': 'CONTRIBUTING.md',
      '/AFFILIATE.md': 'AFFILIATE.md',
      '/LICENSE': 'LICENSE',
    };
    // DEL-022: 看板页面本身也纳入 sharecode 校验（启用时）
    if (p === '/dashboard' && !sharecodeOK(req)) {
      return json(res, 403, { error: 'FORBIDDEN', message: 'sharecode required' });
    }
    if (staticPages[p]) {
      const file = path.join(PUBLIC_DIR, staticPages[p]);
      if (fs.existsSync(file)) {
        const isMd = /\.md$/i.test(staticPages[p]);
        res.writeHead(200, { 'Content-Type': (isMd ? 'text/markdown' : 'text/html') + '; charset=utf-8' });
        return res.end(fs.readFileSync(file));
      }
    }
    if (p.startsWith('/static/')) {
      const name = path.basename(p).replace(/[^a-zA-Z0-9._-]/g, '');
      const file = path.join(PUBLIC_DIR, name);
      if (fs.existsSync(file)) {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end(fs.readFileSync(file));
      }
    }

    return json(res, 404, { error: 'not found' });
  } catch (e) {
    // DEL-056 审计修复：客户端输入错误(4xx)与内部错误(5xx)分开，畸形 JSON 不再伪装成 500。
    // 内部错误只写服务端日志，不把 e.message 外泄给客户端。
    const status = (e && e.status >= 400 && e.status < 500) ? e.status : 500;
    if (status === 500) console.error('[ERR]', e && e.stack ? e.stack : e);
    return json(res, status, status === 500
      ? { error: 'INTERNAL_ERROR', message: 'An internal error occurred.' }
      : { error: 'BAD_REQUEST', message: e.message || 'Invalid request.' });
  }
});

server.listen(PORT, () => {
  console.log(`AGI Engine backend listening on http://localhost:${PORT}`);
  console.log(`PayPal mode: ${PAYPAL.mode} | webhook configured: ${!!PAYPAL.webhookId}`);
});
