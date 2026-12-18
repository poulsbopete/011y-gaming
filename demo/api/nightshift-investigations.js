/**
 * Live NightShift investigation inbox + detail for the Blizzard POC demo.
 *
 * GET  /api/nightshift-investigations
 *      ?id=<conversationId>
 *      ?filter=blizzard|all  (default: blizzard)
 * POST /api/nightshift-investigations
 *      { "prompts": ["..."] } optional — defaults to Blizzard launch set
 *      Starts investigations via Agent Builder converse (nightshift.investigation).
 *
 * Server-only: KIBANA_URL (or ES_URL) + ES_API_KEY / KIBANA_API_KEY
 */

export const BLIZZARD_PROMPTS = [
  'Why is matchmaking queue depth spiking during the launch window?',
  'Did auth login failures cascade into session-gateway errors?',
  'Is session-gateway geo-hop mid-match a hijack or a platform glitch?',
  'Why is store checkout latency climbing while matchmaking is saturated?',
  'Is this an HPA max-replicas ceiling or a significant event?',
  'What should we remediate first — scale matchmaking or roll back auth?',
];

const BLIZZARD_INCLUDE =
  /\b(matchmaking|session-gateway|blizzard|launch window|hpa|queue depth|geo-hop|checkout latency|remediate first|scale matchmaking|roll back auth|auth login)\b/i;
const BLIZZARD_EXCLUDE =
  /\b(amex|big bank|merchant settlement|optblue|issuer_timeout|consumer cards|placeorder|realtime ml|flag gate|connector observability|auth-gateway)\b/i;

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.end(JSON.stringify(body));
}

function kibanaBase() {
  const explicit = (process.env.KIBANA_URL || '').trim().replace(/\/$/, '');
  if (explicit) return explicit;
  const es = (process.env.ES_URL || '').trim().replace(/\/$/, '');
  return es ? es.replace('.es.', '.kb.') : '';
}

function apiKey() {
  return (
    process.env.KIBANA_API_KEY ||
    process.env.ES_API_KEY ||
    process.env.ELASTICSEARCH_API_KEY ||
    process.env.ELASTIC_API_KEY ||
    ''
  ).trim();
}

function esBase() {
  const es = (process.env.ES_URL || process.env.ELASTICSEARCH_URL || '').trim().replace(/\/$/, '');
  if (es) return es;
  const kb = kibanaBase();
  return kb ? kb.replace('.kb.', '.es.') : '';
}

function stripTimeTags(text) {
  if (!text) return '';
  return String(text)
    .replace(/<\/?time[^>]*>/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function kibanaFetch(path, { method = 'GET', body } = {}) {
  const kibana = kibanaBase();
  const key = apiKey();
  const upstream = await fetch(`${kibana}${path}`, {
    method,
    headers: {
      Authorization: `ApiKey ${key}`,
      'kbn-xsrf': 'true',
      'x-elastic-internal-origin': 'kibana',
      'Elastic-Api-Version': '2023-10-31',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await upstream.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { raw: text.slice(0, 500) };
  }
  return { ok: upstream.ok, status: upstream.status, parsed };
}

async function esSearch(index, body) {
  const es = esBase();
  const key = apiKey();
  if (!es || !key) return null;
  const upstream = await fetch(`${es}/${index}/_search`, {
    method: 'POST',
    headers: {
      Authorization: `ApiKey ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!upstream.ok) return null;
  return upstream.json();
}

function nightshiftHref(conversationId) {
  const kibana = kibanaBase();
  if (!kibana) return null;
  if (!conversationId) return `${kibana}/app/nightshift`;
  return `${kibana}/app/nightshift?conversationId=${encodeURIComponent(conversationId)}`;
}

function slimConversation(c) {
  const meta = c.metadata || {};
  const trigger = c.rounds?.[0]?.input?.message || null;
  return {
    id: c.id,
    title: c.title || 'Investigation',
    status: meta.status || c.status || 'open',
    runStatus: c.status || null,
    severity: (meta.severity || 'medium').toLowerCase(),
    summary: stripTimeTags(meta.summary || ''),
    verdict: stripTimeTags(meta.verdict || ''),
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    agentId: c.agent_id,
    href: nightshiftHref(c.id),
    trigger: trigger || null,
  };
}

function isBlizzardInvestigation(item) {
  const hay = `${item.title || ''} ${item.summary || ''} ${item.verdict || ''} ${item.trigger || ''}`;
  if (BLIZZARD_EXCLUDE.test(hay)) return false;
  return BLIZZARD_INCLUDE.test(hay);
}

async function loadHypotheses(conversationId) {
  const res = await esSearch('.kibana-investigation-hypotheses-*', {
    size: 1,
    sort: [{ updatedAt: { order: 'desc', unmapped_type: 'date' } }],
    query: {
      bool: {
        should: [
          { term: { 'conversationId.keyword': conversationId } },
          { term: { conversationId } },
        ],
        minimum_should_match: 1,
      },
    },
  });
  const src = res?.hits?.hits?.[0]?._source;
  if (!src?.hypotheses) return [];
  return src.hypotheses.map((h) => ({
    candidate: h.candidate || 'Hypothesis',
    confidence: typeof h.confidence === 'number' ? h.confidence : null,
    status: h.status || 'investigating',
    reason: stripTimeTags(h.reason || ''),
    evidence: Array.isArray(h.evidence)
      ? h.evidence.map((e) => e.description || e).filter(Boolean)
      : [],
  }));
}

async function loadImpact(conversationId) {
  const res = await esSearch('.kibana-investigation-impact-*', {
    size: 1,
    sort: [{ updatedAt: { order: 'desc', unmapped_type: 'date' } }],
    query: {
      bool: {
        should: [
          { term: { 'conversationId.keyword': conversationId } },
          { term: { conversationId } },
        ],
        minimum_should_match: 1,
      },
    },
  });
  const src = res?.hits?.hits?.[0]?._source;
  if (!src) return null;
  return {
    summary: stripTimeTags(src.summary || ''),
    evidence: src.evidence?.description ? stripTimeTags(src.evidence.description) : null,
  };
}

async function loadSubject(conversationId) {
  const res = await esSearch('.kibana-investigation-subject-*', {
    size: 1,
    query: {
      bool: {
        should: [
          { term: { 'conversationId.keyword': conversationId } },
          { term: { conversationId } },
        ],
        minimum_should_match: 1,
      },
    },
  });
  return res?.hits?.hits?.[0]?._source || null;
}

function severityCounts(items) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const item of items) {
    const sev = (item.severity || 'medium').toLowerCase();
    if (counts[sev] !== undefined) counts[sev] += 1;
  }
  return counts;
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function startInvestigations(prompts) {
  const started = [];
  for (const input of prompts) {
    const r = await kibanaFetch('/api/agent_builder/converse', {
      method: 'POST',
      body: {
        agent_id: 'nightshift.investigation',
        input,
      },
    });
    const conversationId =
      r.parsed?.conversation_id ||
      r.parsed?.conversationId ||
      r.parsed?.id ||
      null;
    started.push({
      ok: r.ok,
      status: r.status,
      prompt: input,
      conversationId,
      href: conversationId ? nightshiftHref(conversationId) : null,
      error: r.ok ? null : r.parsed?.message || r.parsed?.error || `HTTP ${r.status}`,
      // converse may chat without a full Investigate document set — caller verifies inbox
      responsePreview: typeof r.parsed?.response === 'string' ? r.parsed.response.slice(0, 240) : null,
    });
  }
  return started;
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

  const kibana = kibanaBase();
  const key = apiKey();
  const configured = Boolean(kibana && key);
  const href = nightshiftHref();

  if (!configured) {
    json(res, 503, {
      configured: false,
      error: 'Set KIBANA_URL (or ES_URL) and ES_API_KEY / KIBANA_API_KEY for NightShift investigations.',
      href,
    });
    return;
  }

  try {
    if (req.method === 'POST') {
      const body = await readJson(req);
      const prompts = Array.isArray(body.prompts) && body.prompts.length
        ? body.prompts.map((p) => String(p).slice(0, 500))
        : BLIZZARD_PROMPTS;
      const started = await startInvestigations(prompts);
      const okCount = started.filter((s) => s.ok).length;
      json(res, okCount ? 200 : 502, {
        ok: okCount > 0,
        configured: true,
        href,
        prompts,
        started,
        message:
          okCount === prompts.length
            ? `Started ${okCount} NightShift investigations via converse.`
            : `Started ${okCount}/${prompts.length}. If inbox is empty, open NightShift Investigate manually after seeding incident fuel.`,
        hint: 'Seed fuel first: POST /api/seed-nightshift-incident',
      });
      return;
    }

    if (req.method !== 'GET') {
      json(res, 405, { error: 'Use GET or POST' });
      return;
    }

    const url = new URL(req.url || '/', 'http://localhost');
    const id = (url.searchParams.get('id') || '').trim();
    const filter = (url.searchParams.get('filter') || 'blizzard').toLowerCase();

    if (id) {
      const detail = await kibanaFetch(`/api/agent_builder/conversations/${encodeURIComponent(id)}`);
      if (!detail.ok) {
        json(res, detail.status || 502, {
          configured: true,
          error: detail.parsed?.message || `Conversation fetch failed (${detail.status})`,
          href,
        });
        return;
      }
      const slim = slimConversation(detail.parsed);
      const [hypotheses, impact, subject] = await Promise.all([
        loadHypotheses(id),
        loadImpact(id),
        loadSubject(id),
      ]);
      if (!slim.trigger && subject?.summary) slim.trigger = subject.summary;
      json(res, 200, {
        configured: true,
        href,
        filter,
        blizzard: isBlizzardInvestigation({ ...slim, trigger: slim.trigger || subject?.summary }),
        investigation: {
          ...slim,
          trigger: slim.trigger || subject?.summary || null,
          hypotheses,
          impact,
        },
      });
      return;
    }

    const list = await kibanaFetch(
      '/api/agent_builder/conversations?agent_id=nightshift.investigation&page=1&per_page=50',
    );
    if (!list.ok) {
      json(res, list.status || 502, {
        configured: true,
        error: list.parsed?.message || `List failed (${list.status})`,
        href,
      });
      return;
    }

    const results = Array.isArray(list.parsed?.results) ? list.parsed.results : [];
    const all = results.map(slimConversation);
    const blizzard = all.filter(isBlizzardInvestigation);
    const investigations = filter === 'all' ? all : blizzard;
    const counts = severityCounts(investigations);
    const inProgress = investigations.filter(
      (i) => i.runStatus === 'in_progress' || i.status === 'in_progress',
    );

    json(res, 200, {
      configured: true,
      href,
      project: kibana.replace(/^https?:\/\//, '').split('.')[0],
      filter,
      total: list.parsed?.pagination?.total ?? all.length,
      shown: investigations.length,
      blizzardCount: blizzard.length,
      allCount: all.length,
      severity: counts,
      inProgressCount: inProgress.length,
      prompts: BLIZZARD_PROMPTS,
      investigations,
    });
  } catch (err) {
    json(res, 500, {
      configured: true,
      error: err instanceof Error ? err.message : String(err),
      href,
    });
  }
}
