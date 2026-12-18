/**
 * Seed Blizzard launch-night incident fuel into Observability (nightshift-demo)
 * for NightShift Investigate: ERROR logs, failed traces, queue-depth metrics.
 *
 * POST /api/seed-nightshift-incident
 * GET  /api/seed-nightshift-incident → { configured }
 */
function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.end(JSON.stringify(body));
}

function esBase() {
  return (process.env.ES_URL || process.env.ELASTICSEARCH_URL || '').trim().replace(/\/$/, '');
}

function apiKey() {
  return (
    process.env.ES_API_KEY ||
    process.env.ELASTICSEARCH_API_KEY ||
    process.env.KIBANA_API_KEY ||
    process.env.ELASTIC_API_KEY ||
    ''
  ).trim();
}

function iso(ms) {
  return new Date(ms).toISOString();
}

function bulkLines(docs) {
  const lines = [];
  for (const doc of docs) {
    lines.push(JSON.stringify({ create: {} }));
    lines.push(JSON.stringify(doc));
  }
  return `${lines.join('\n')}\n`;
}

function buildDocs(now = Date.now()) {
  const tOld = now - 180_000;
  const tMid = now - 90_000;
  const studio = {
    demo: 'blizzard',
    studio: 'Blizzard',
    source: 'vercel-seed-nightshift-incident',
    traffic: 'inject-errors',
  };

  const logs = [
    {
      '@timestamp': iso(tOld),
      observed_timestamp: iso(tOld),
      data_stream: { type: 'logs', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'matchmaking',
          'deployment.environment': 'blizzard-launch',
          'service.instance.id': 'mm-usw-1',
          'host.name': 'mm-usw-1',
          'telemetry.sdk.name': 'opentelemetry',
          'telemetry.sdk.language': 'nodejs',
          'aether.studio': 'Blizzard',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      severity_text: 'ERROR',
      body: {
        text: 'matchmaking ticket allocate failed: no healthy session-gateway queue_depth=842 region=us-west hpa_replicas=10/10',
      },
      attributes: { 'log.level': 'ERROR', ...studio, aether_matchmaking_queue_depth: 842 },
    },
    {
      '@timestamp': iso(tMid),
      observed_timestamp: iso(tMid),
      data_stream: { type: 'logs', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'auth',
          'deployment.environment': 'blizzard-launch',
          'service.instance.id': 'auth-usw-1',
          'host.name': 'auth-usw-1',
          'telemetry.sdk.name': 'opentelemetry',
          'telemetry.sdk.language': 'nodejs',
          'aether.studio': 'Blizzard',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      severity_text: 'ERROR',
      body: {
        text: 'login failed invalid_refresh_token auth_failure_spike source.ip=known_bad_range region=us-west',
      },
      attributes: { 'log.level': 'ERROR', ...studio },
    },
    {
      '@timestamp': iso(now),
      observed_timestamp: iso(now),
      data_stream: { type: 'logs', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'session-gateway',
          'deployment.environment': 'blizzard-launch',
          'service.instance.id': 'sgw-usw-1',
          'host.name': 'sgw-usw-1',
          'telemetry.sdk.name': 'opentelemetry',
          'telemetry.sdk.language': 'nodejs',
          'aether.studio': 'Blizzard',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      severity_text: 'ERROR',
      body: {
        text: 'session bind failed: matchmaking correlation id missing geo_hop mid-match region=us-west->apac',
      },
      attributes: { 'log.level': 'ERROR', ...studio },
    },
    {
      '@timestamp': iso(now),
      observed_timestamp: iso(now),
      data_stream: { type: 'logs', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'store',
          'deployment.environment': 'blizzard-launch',
          'service.instance.id': 'store-use-1',
          'host.name': 'store-use-1',
          'telemetry.sdk.name': 'opentelemetry',
          'telemetry.sdk.language': 'nodejs',
          'aether.studio': 'Blizzard',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      severity_text: 'ERROR',
      body: {
        text: 'store checkout declined: payment_processor_timeout latency_p95_ms=3100 matchmaking_saturated=true',
      },
      attributes: { 'log.level': 'ERROR', ...studio },
    },
    {
      '@timestamp': iso(tMid),
      observed_timestamp: iso(tMid),
      data_stream: { type: 'logs', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'matchmaking',
          'deployment.environment': 'blizzard-launch',
          'service.instance.id': 'mm-usw-2',
          'host.name': 'mm-usw-2',
          'telemetry.sdk.name': 'opentelemetry',
          'telemetry.sdk.language': 'nodejs',
          'aether.studio': 'Blizzard',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      severity_text: 'WARN',
      body: {
        text: 'matchmaking wait_seconds elevated in us-west queue_depth=791 hpa_at_max=true',
      },
      attributes: { 'log.level': 'WARN', ...studio, aether_matchmaking_queue_depth: 791 },
    },
    {
      '@timestamp': iso(now),
      observed_timestamp: iso(now),
      data_stream: { type: 'logs', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'auth',
          'deployment.environment': 'blizzard-launch',
          'service.instance.id': 'auth-usw-2',
          'host.name': 'auth-usw-2',
          'telemetry.sdk.name': 'opentelemetry',
          'telemetry.sdk.language': 'nodejs',
          'aether.studio': 'Blizzard',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      severity_text: 'ERROR',
      body: {
        text: 'login rate-limit exceeded cascading to session-gateway bind failures',
      },
      attributes: { 'log.level': 'ERROR', ...studio },
    },
  ];

  // Extra login failures so NightShift sees a spike pattern
  for (let i = 0; i < 12; i++) {
    const ts = now - i * 12_000;
    logs.push({
      '@timestamp': iso(ts),
      observed_timestamp: iso(ts),
      data_stream: { type: 'logs', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'auth',
          'deployment.environment': 'blizzard-launch',
          'service.instance.id': `auth-burst-${i % 3}`,
          'host.name': `auth-burst-${i % 3}`,
          'telemetry.sdk.name': 'opentelemetry',
          'telemetry.sdk.language': 'nodejs',
          'aether.studio': 'Blizzard',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      severity_text: 'ERROR',
      body: { text: `login failed credential_stuffing_candidate attempt=${i} region=us-west` },
      attributes: { 'log.level': 'ERROR', ...studio },
    });
  }

  const traces = [
    ['matchmaking', 'POST /v1/matchmaking/tickets', tOld],
    ['auth', 'POST /v1/auth/login', tMid],
    ['session-gateway', 'POST /v1/sessions', now],
    ['store', 'POST /v1/store/checkout', now],
    ['matchmaking', 'GET /v1/matchmaking/queue', tMid],
    ['auth', 'POST /v1/auth/refresh', now - 30_000],
  ].map(([svc, span, ts], i) => ({
    '@timestamp': iso(ts),
    data_stream: { type: 'traces', dataset: 'generic.otel', namespace: 'default' },
    service: { name: svc },
    deployment: { environment: 'blizzard-launch' },
    event: { outcome: 'failure' },
    span: { name: span, kind: 'server' },
    trace: { id: `blz-${svc.slice(0, 3)}-${ts}-${i}` },
    labels: { ...studio },
  }));

  const metrics = [
    {
      '@timestamp': iso(tOld),
      data_stream: { type: 'metrics', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'matchmaking',
          'deployment.environment': 'blizzard-launch',
          'aether.studio': 'Blizzard',
          'service.instance.id': 'mm-usw-1',
          'host.name': 'mm-usw-1',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      metrics: { aether_matchmaking_queue_depth: 420, 'http.server.request.duration': 0.9 },
      unit: '1',
    },
    {
      '@timestamp': iso(tMid),
      data_stream: { type: 'metrics', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'matchmaking',
          'deployment.environment': 'blizzard-launch',
          'aether.studio': 'Blizzard',
          'service.instance.id': 'mm-usw-1',
          'host.name': 'mm-usw-1',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      metrics: { aether_matchmaking_queue_depth: 710, 'http.server.request.duration': 1.8 },
      unit: '1',
    },
    {
      '@timestamp': iso(now),
      data_stream: { type: 'metrics', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'matchmaking',
          'deployment.environment': 'blizzard-launch',
          'aether.studio': 'Blizzard',
          'service.instance.id': 'mm-usw-1',
          'host.name': 'mm-usw-1',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      metrics: {
        aether_matchmaking_queue_depth: 842,
        'http.server.request.duration': 2.6,
        hpa_replicas: 10,
      },
      unit: '1',
    },
    {
      '@timestamp': iso(now),
      data_stream: { type: 'metrics', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'auth',
          'deployment.environment': 'blizzard-launch',
          'aether.studio': 'Blizzard',
          'service.instance.id': 'auth-usw-1',
          'host.name': 'auth-usw-1',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      metrics: {
        aether_auth_logins_total: 180,
        aether_auth_login_failures: 96,
        'http.server.request.duration': 2.1,
      },
      unit: '1',
    },
    {
      '@timestamp': iso(now),
      data_stream: { type: 'metrics', dataset: 'generic.otel', namespace: 'default' },
      resource: {
        attributes: {
          'service.name': 'store',
          'deployment.environment': 'blizzard-launch',
          'aether.studio': 'Blizzard',
          'service.instance.id': 'store-use-1',
          'host.name': 'store-use-1',
        },
      },
      scope: { name: 'blizzard.gaming.demo', version: '1.0.0' },
      metrics: { 'http.server.request.duration': 3.1 },
      unit: 's',
    },
  ];

  return { logs, traces, metrics };
}

async function bulkIndex(es, key, index, docs) {
  const upstream = await fetch(`${es}/${index}/_bulk?refresh=wait_for`, {
    method: 'POST',
    headers: {
      Authorization: `ApiKey ${key}`,
      'Content-Type': 'application/x-ndjson',
    },
    body: bulkLines(docs),
  });
  const text = await upstream.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { raw: text.slice(0, 400) };
  }
  const errors = Boolean(parsed?.errors);
  const firstError = errors
    ? (parsed.items || []).find((it) => it.create?.error || it.index?.error)
    : null;
  return {
    ok: upstream.ok && !errors,
    status: upstream.status,
    count: docs.length,
    errors,
    firstError: firstError?.create?.error || firstError?.index?.error || null,
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const es = esBase();
  const key = apiKey();
  const configured = Boolean(es && key);

  if (req.method === 'GET') {
    json(res, 200, { configured, esHost: es ? es.replace(/^https?:\/\//, '').split('/')[0] : null });
    return;
  }
  if (req.method !== 'POST') {
    json(res, 405, { error: 'Use POST to seed the launch incident' });
    return;
  }
  if (!configured) {
    json(res, 503, { error: 'Set ES_URL + ES_API_KEY to seed NightShift incident fuel.' });
    return;
  }

  try {
    const { logs, traces, metrics } = buildDocs();
    const [logsR, tracesR, metricsR] = await Promise.all([
      bulkIndex(es, key, 'logs-generic.otel-default', logs),
      bulkIndex(es, key, 'traces-generic.otel-default', traces),
      bulkIndex(es, key, 'metrics-generic.otel-default', metrics),
    ]);
    const ok = logsR.ok && tracesR.ok && metricsR.ok;
    json(res, ok ? 200 : 502, {
      ok,
      message: ok
        ? 'Seeded Blizzard launch-night incident fuel for NightShift (logs, traces, metrics).'
        : 'Partial seed failure — check firstError.',
      results: { logs: logsR, traces: tracesR, metrics: metricsR },
      hint: 'Open NightShift Investigate or POST /api/nightshift-investigations to start Blizzard prompts.',
    });
  } catch (err) {
    json(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
}
