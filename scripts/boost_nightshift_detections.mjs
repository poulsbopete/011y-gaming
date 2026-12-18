#!/usr/bin/env node
/**
 * Boost NightShift Detections page counts (Signals / Significant events).
 *
 * NightShift only escalates when rule-event rates show a non-stationary
 * change_point (spike/dip). Steady ERROR noise stays "stationary" and never
 * becomes a Signal. This script:
 *   1) injects a sharp ERROR/5xx log burst into logs-generic.otel-default
 *   2) runs change_point scan + writes Signals for non-stationary rules
 *   3) triggers Significant Events discovery
 *
 * Usage (from repo root, with demo/.env.local loaded):
 *   node --env-file=demo/.env.local scripts/boost_nightshift_detections.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

function loadEnv() {
  const p = resolve(root, 'demo/.env.local');
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m || process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^"|"$/g, '').trim();
  }
}

loadEnv();

const ES = (process.env.ES_URL || process.env.ELASTICSEARCH_URL || '').replace(/\/$/, '');
const KB = (process.env.KIBANA_URL || process.env.ELASTIC_KIBANA_URL || '').replace(/\/$/, '');
const KEY = (
  process.env.KIBANA_API_KEY ||
  process.env.ES_API_KEY ||
  process.env.ELASTIC_API_KEY ||
  ''
).trim();

if (!ES || !KB || !KEY) {
  console.error('Need ES_URL, KIBANA_URL, and KIBANA_API_KEY/ES_API_KEY');
  process.exit(1);
}

const headers = {
  Authorization: `ApiKey ${KEY}`,
  'kbn-xsrf': 'true',
  'x-elastic-internal-origin': 'Kibana',
  'Content-Type': 'application/json',
};

async function kb(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${KB}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${text.slice(0, 400)}`);
  return json;
}

async function bulkLogs(docs) {
  const lines = [];
  for (const d of docs) {
    lines.push(JSON.stringify({ create: {} }));
    lines.push(JSON.stringify(d));
  }
  const res = await fetch(`${ES}/logs-generic.otel-default/_bulk?refresh=wait_for`, {
    method: 'POST',
    headers: {
      Authorization: `ApiKey ${KEY}`,
      'Content-Type': 'application/x-ndjson',
    },
    body: `${lines.join('\n')}\n`,
  });
  const out = await res.json();
  if (out.errors) throw new Error(`bulk errors: ${JSON.stringify(out.items?.slice(0, 2))}`);
  return out.items?.length || 0;
}

function iso(ms) {
  return new Date(ms).toISOString();
}

function buildBurst(now = Date.now(), n = 200) {
  const services = ['matchmaking', 'auth', 'session-gateway', 'store'];
  const msgs = [
    'ERROR HTTP 503 queue_overflow launch_token=BLZ-LAUNCH-88421',
    'ERROR matchmaking allocate failed: no healthy session-gateway',
    'ERROR BATTLENET_TOKEN_INTROSPECTION_TIMEOUT upstream=authz-edge',
    'ERROR SESSION_FANOUT_BACKPRESSURE dropped streams',
  ];
  const docs = [];
  for (let i = 0; i < n; i++) {
    const ts = now - (i % 90) * 1000;
    const svc = services[i % services.length];
    docs.push({
      '@timestamp': iso(ts),
      observed_timestamp: iso(ts),
      data_stream: { type: 'logs', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': svc,
          'deployment.environment': 'blizzard-launch',
          'service.instance.id': `${svc}-boost-${i % 8}`,
          'host.name': `${svc}-boost-${i % 8}`,
          'aether.studio': 'Blizzard',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      severity_text: 'ERROR',
      http: { response: { status_code: i % 2 === 0 ? 500 : 503 } },
      body: { text: `${msgs[i % msgs.length]} boost_id=${i} corr=${randomUUID().slice(0, 8)}` },
      attributes: {
        'log.level': 'ERROR',
        'http.response.status_code': i % 2 === 0 ? 500 : 503,
        demo: 'blizzard',
        studio: 'Blizzard',
        source: 'nightshift-detection-boost',
      },
    });
  }
  return docs;
}

async function writeSpikesFromScan() {
  const scan = await kb('/internal/significant_events/detections/workflow/_change_point_scan', {
    method: 'POST',
    body: { lookback: 'now-40m', bucketInterval: '1m' },
  });
  const alertIndex = scan.alertIndex || '.rule-events';
  const detections = [];
  for (const b of scan.aggregations?.by_rule?.buckets || []) {
    const types = b.change_points?.type || {};
    let ctype = null;
    let pValue = 0;
    for (const [t, meta] of Object.entries(types)) {
      if (t === 'stationary') continue;
      ctype = t;
      pValue = meta?.p_value ?? 0;
      break;
    }
    if (!ctype) {
      console.log(`  skip stationary: ${JSON.stringify(b.rule_name)}`);
      continue;
    }
    let name = 'unknown';
    try {
      name = Object.values(b.rule_name.top[0].metrics)[0];
    } catch {
      /* ignore */
    }
    const sev = Math.max(b.severity_score || 60, 85);
    detections.push({
      detection_id: `${b.key}-boost-${randomUUID().slice(0, 8)}`,
      rule_uuid: b.key,
      rule_name: name,
      source_id: b.source_id || 'e11c5d24-d9e2-4a53-9f30-26d627b2c946',
      change_point_type: ctype,
      p_value: pValue ?? 0,
      change_point_at: b.change_point_at || new Date().toISOString(),
      severity_score: sev,
      alert_index: alertIndex,
      workflow_execution_id: `boost-${randomUUID().slice(0, 8)}`,
    });
    console.log(`  queue ${name} ${ctype} sev=${sev}`);
  }
  if (!detections.length) {
    console.log('  no non-stationary change points yet (rules may need ~1–2m to fire)');
    return 0;
  }
  const out = await kb('/internal/significant_events/detections', {
    method: 'POST',
    body: { detections },
  });
  return out.count ?? detections.length;
}

async function counts() {
  const [events, dets] = await Promise.all([
    kb('/internal/significant_events/events?perPage=25'),
    kb('/internal/significant_events/detections?perPage=25'),
  ]);
  return { events: events.total ?? 0, signals: dets.total ?? 0, eventTitles: (events.hits || []).map((h) => h.title) };
}

async function main() {
  console.log('1) inject ERROR/5xx burst…');
  const n = await bulkLogs(buildBurst());
  console.log(`   wrote ${n} log docs`);

  console.log('2) wait 75s for rules to emit .rule-events…');
  await new Promise((r) => setTimeout(r, 75_000));

  console.log('3) change_point scan → write Signals…');
  const written = await writeSpikesFromScan();
  console.log(`   wrote ${written} signal(s)`);

  console.log('4) trigger Significant Events discovery…');
  const disc = await kb('/internal/streams/significant_events/discovery/_execute', {
    method: 'POST',
    body: { action: 'trigger' },
  });
  console.log(`   discovery executionId=${disc.executionId}`);

  const before = await counts();
  console.log(`5) now: Signals=${before.signals} Significant events=${before.events}`);
  for (const t of before.eventTitles) console.log(`   - ${t}`);
  console.log('   Discovery usually finishes in 1–3 minutes; refresh Detections if counts lag.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
