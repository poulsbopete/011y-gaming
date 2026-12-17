/**
 * Live NightShift investigation inbox + detail for the Blizzard POC demo.
 *
 * Lists Agent Builder conversations for agent `nightshift.investigation`,
 * and enriches detail with hypothesis / impact docs from system indices.
 *
 * GET /api/nightshift-investigations
 * GET /api/nightshift-investigations?id=<conversationId>
 *
 * Server-only: KIBANA_URL (or ES_URL) + ES_API_KEY / KIBANA_API_KEY
 */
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

async function kibanaFetch(path) {
  const kibana = kibanaBase();
  const key = apiKey();
  const upstream = await fetch(`${kibana}${path}`, {
    headers: {
      Authorization: `ApiKey ${key}`,
      'kbn-xsrf': 'true',
      'x-elastic-internal-origin': 'kibana',
      'Elastic-Api-Version': '2023-10-31',
      'Content-Type': 'application/json',
    },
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
  const trigger =
    c.rounds?.[0]?.input?.message ||
    (Array.isArray(c.rounds) ? null : null);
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

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'GET') {
    json(res, 405, { error: 'Use GET' });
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
    const url = new URL(req.url || '/', 'http://localhost');
    const id = (url.searchParams.get('id') || '').trim();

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
      '/api/agent_builder/conversations?agent_id=nightshift.investigation&page=1&per_page=25',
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
    const investigations = results.map(slimConversation);
    const counts = severityCounts(investigations);
    const inProgress = investigations.filter((i) => i.runStatus === 'in_progress' || i.status === 'in_progress');

    json(res, 200, {
      configured: true,
      href,
      project: kibana.replace(/^https?:\/\//, '').split('.')[0],
      total: list.parsed?.pagination?.total ?? investigations.length,
      severity: counts,
      inProgressCount: inProgress.length,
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
