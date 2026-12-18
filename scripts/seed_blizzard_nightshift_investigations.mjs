#!/usr/bin/env node
/**
 * Seed Blizzard launch incident fuel, then start NightShift investigations
 * via Agent Builder converse (agent_id: nightshift.investigation).
 *
 * Usage (from repo root, with demo/.env.local loaded):
 *   node --env-file=demo/.env.local scripts/seed_blizzard_nightshift_investigations.mjs
 *   SKIP_SEED=1 node --env-file=demo/.env.local scripts/seed_blizzard_nightshift_investigations.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    if (!(k in process.env)) process.env[k] = v;
  }
}

loadEnvFile(resolve(root, 'demo/.env.local'));
loadEnvFile(resolve(root, 'demo/.env'));

const PROMPTS = [
  'Why is matchmaking queue depth spiking during the launch window?',
  'Did auth login failures cascade into session-gateway errors?',
  'Is session-gateway geo-hop mid-match a hijack or a platform glitch?',
  'Why is store checkout latency climbing while matchmaking is saturated?',
  'Is this an HPA max-replicas ceiling or a significant event?',
  'What should we remediate first — scale matchmaking or roll back auth?',
];

function kibanaBase() {
  const kb = (process.env.KIBANA_URL || '').replace(/\/$/, '');
  if (kb) return kb;
  const es = (process.env.ES_URL || '').replace(/\/$/, '');
  return es ? es.replace('.es.', '.kb.') : '';
}

function apiKey() {
  return (
    process.env.KIBANA_API_KEY ||
    process.env.ES_API_KEY ||
    process.env.ELASTICSEARCH_API_KEY ||
    ''
  ).trim();
}

async function kbn(method, path, body) {
  const r = await fetch(`${kibanaBase()}${path}`, {
    method,
    headers: {
      Authorization: `ApiKey ${apiKey()}`,
      'kbn-xsrf': 'true',
      'x-elastic-internal-origin': 'kibana',
      'Elastic-Api-Version': '2023-10-31',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { raw: text.slice(0, 400) };
  }
  return { ok: r.ok, status: r.status, parsed };
}

async function seedIncidentLocal() {
  // Dynamic import of the Vercel handler helpers by re-running bulk via ES
  const { default: handler } = await import('../demo/api/seed-nightshift-incident.js');
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end(b) {
      this.body = b;
    },
  };
  await handler({ method: 'POST' }, res);
  return JSON.parse(res.body || '{}');
}

async function main() {
  const kb = kibanaBase();
  const key = apiKey();
  if (!kb || !key) {
    console.error('Need KIBANA_URL/ES_URL + ES_API_KEY');
    process.exit(1);
  }
  console.log('Kibana', kb);

  if (process.env.SKIP_SEED !== '1') {
    console.log('Seeding launch incident fuel…');
    const seeded = await seedIncidentLocal();
    console.log('Seed:', seeded.ok ? 'ok' : 'fail', seeded.message || seeded.error || '');
    if (!seeded.ok) process.exit(1);
  } else {
    console.log('SKIP_SEED=1 — skipping incident fuel');
  }

  console.log(`Starting ${PROMPTS.length} investigations via converse…`);
  for (const input of PROMPTS) {
    const r = await kbn('POST', '/api/agent_builder/converse', {
      agent_id: 'nightshift.investigation',
      input,
    });
    const id = r.parsed?.conversation_id || r.parsed?.conversationId || null;
    console.log(r.ok ? 'OK' : 'FAIL', r.status, id || '', '—', input.slice(0, 60));
    if (!r.ok) console.log(' ', r.parsed?.message || r.parsed?.raw || r.parsed);
  }

  const list = await kbn(
    'GET',
    '/api/agent_builder/conversations?agent_id=nightshift.investigation&page=1&per_page=20',
  );
  const n = list.parsed?.results?.length ?? 0;
  console.log(`Inbox sample: ${n} conversations (total ${list.parsed?.pagination?.total})`);
  console.log(`Open: ${kb}/app/nightshift`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
