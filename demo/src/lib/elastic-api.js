const O11Y_DEFAULT = 'https://nightshift-demo-e90845.kb.eastus.azure.elastic.cloud';
const SECURITY_DEFAULT = 'https://my-security-project-ac9463.kb.us-central1.gcp.elastic.cloud';
const TIME = { from: 'now-24h', to: 'now' };

const AETHER_SERVICES = [
  'matchmaking',
  'auth',
  'session-gateway',
  'store',
  'aether-games-fleet',
];

const AETHER_SERVICE_WHERE = `service.name IN (${AETHER_SERVICES.map((s) => `"${s}"`).join(', ')})`;

// Discover: Aether gaming services only (otel-demo also holds other tenants).
export const AETHER_DISCOVER_ESQL = [
  'FROM metrics-*',
  `| WHERE ${AETHER_SERVICE_WHERE}`,
  '| STATS metric_points = COUNT(*) BY service.name',
  '| SORT metric_points DESC',
  '| LIMIT 15',
].join(' ');

export const AETHER_MATCHMAKING_ESQL = [
  'FROM metrics-*',
  '| WHERE service.name == "matchmaking" OR service.name == "aether-games-fleet"',
  '| STATS samples = COUNT(*) BY service.name',
  '| SORT samples DESC',
  '| LIMIT 10',
].join(' ');

export const AETHER_AUTH_ESQL = [
  'FROM metrics-*',
  '| WHERE service.name == "auth" OR service.name == "aether-games-fleet"',
  '| STATS samples = COUNT(*) BY service.name',
  '| SORT samples DESC',
  '| LIMIT 10',
].join(' ');

export const AETHER_TRACES_ESQL = [
  'FROM traces-*',
  `| WHERE ${AETHER_SERVICE_WHERE}`,
  '| STATS spans = COUNT(*) BY service.name',
  '| SORT spans DESC',
  '| LIMIT 15',
].join(' ');

function risonQuote(str) {
  if (/^[\w\-.*@]+$/.test(str)) return str;
  return `'${String(str).replace(/'/g, "!'")}'`;
}

function risonEncode(value) {
  if (value === null || value === undefined) return '!n';
  if (value === true) return '!t';
  if (value === false) return '!f';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return risonQuote(value);
  if (Array.isArray(value)) {
    return value.length ? `!(${value.map(risonEncode).join(',')})` : '!()';
  }
  if (typeof value === 'object') {
    return `(${Object.entries(value).map(([k, v]) => `${k}:${risonEncode(v)}`).join(',')})`;
  }
  return String(value);
}

export function getO11yKibanaUrl() {
  return (import.meta.env.VITE_KIBANA_URL || O11Y_DEFAULT).replace(/\/$/, '');
}

export function getSecurityKibanaUrl() {
  return (import.meta.env.VITE_SECURITY_KIBANA_URL || SECURITY_DEFAULT).replace(/\/$/, '');
}

export function getO11yEsUrl() {
  return (import.meta.env.VITE_ES_URL || 'https://nightshift-demo-e90845.es.eastus.azure.elastic.cloud').replace(/\/$/, '');
}

/** Deep link into a NightShift investigation conversation. */
export function kibanaNightshiftInvestigationUrl(kibanaBase, conversationId) {
  const base = kibanaNightshiftUrl(kibanaBase);
  if (!conversationId) return base;
  return `${base}?conversationId=${encodeURIComponent(conversationId)}`;
}

export function getSecurityEsUrl() {
  return (import.meta.env.VITE_SECURITY_ES_URL || 'https://my-security-project-ac9463.es.us-central1.gcp.elastic.cloud').replace(/\/$/, '');
}

export function kibanaHostLabel(kibanaBase) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/^https?:\/\//, '');
  return base.split('.')[0] || base;
}

export function kibanaDiscoverUrl(kibanaBase, { query, timeFrom = TIME.from, timeTo = TIME.to } = {}) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  if (!base) return null;
  const esql = query || AETHER_DISCOVER_ESQL;
  const appState = {
    dataSource: { type: 'esql' },
    filters: [],
    interval: 'auto',
    query: { esql },
    sort: [],
  };
  const globalState = {
    filters: [],
    refreshInterval: { pause: true, value: 60000 },
    time: { from: timeFrom, to: timeTo },
  };
  return `${base}/app/discover#/?_g=${risonEncode(globalState)}&_a=${risonEncode(appState)}`;
}

export function kibanaDashboardsUrl(kibanaBase) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  return `${base}/app/dashboards#/list?_g=(time:(from:now-24h,to:now))`;
}

/** Fixed POV dashboards for Loki A2A stub logs (see scripts/seed_loki_stub_dashboards.py). */
export function kibanaDashboardViewUrl(kibanaBase, dashboardId) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  return `${base}/app/dashboards#/view/${dashboardId}?_g=(time:(from:now-24h,to:now))`;
}

export const LOKI_STUB_DASH_AUTH = 'aether-loki-stub-auth-logs';
export const LOKI_STUB_DASH_LAUNCH = 'aether-loki-stub-launch-window';

/** Live otel-demo (and Instruqt after Lab 1 migrate) dashboard sprawl inventory. */
export const AETHER_LAUNCH_OPS_DASHBOARD_ID = 'aether-launch-ops';
export const HORIZON_SPRAWL_DASHBOARD_ID = 'horizon-dashboard-sprawl';
export const DASHBOARD_SCHEMA_DRIFT_WORKFLOW_ID = 'dashboard-schema-drift-check';
export const DASHBOARD_SCHEMA_DRIFT_RULE_ID = 'dashboard-schema-drift';
export const LAUNCH_NIGHT_WORKFLOW_ID = 'aether-launch-night';
/** Product workflow from Elastic Workflows Template Library (broken-widget-hunter). */
export const BROKEN_WIDGET_HUNTER_WORKFLOW_ID = 'broken-widget-hunter';

export function kibanaWorkflowUrl(kibanaBase, workflowId) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  return `${base}/app/workflows/${encodeURIComponent(workflowId)}`;
}

/** Workflows app — Template Library tab (Broken Widget Hunter ships here). */
export function kibanaWorkflowsLibraryUrl(kibanaBase) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  return `${base}/app/workflows`;
}

export function kibanaManagementRuleUrl(kibanaBase, ruleId) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  return `${base}/app/management/insightsAndAlerting/triggersActions/rule/${encodeURIComponent(ruleId)}`;
}

export function kibanaStreamsUrl(kibanaBase) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  return `${base}/app/streams`;
}

/** APM service inventory — populated after Seed live metrics (OTLP traces). */
export function kibanaObservabilityServicesUrl(kibanaBase, { serviceName } = {}) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  const params = new URLSearchParams({
    comparisonEnabled: 'true',
    environment: 'ENVIRONMENT_ALL',
    lagAhead: 'off',
    rangeFrom: 'now-24h',
    rangeTo: 'now',
  });
  if (serviceName) {
    params.set('kuery', `service.name : "${serviceName}"`);
  }
  return `${base}/app/apm/services?${params.toString()}`;
}

export function kibanaApmServiceUrl(kibanaBase, serviceName = 'matchmaking', tab = 'transactions') {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  const page = ['overview', 'transactions', 'metrics', 'errors', 'dependencies'].includes(tab)
    ? tab
    : 'transactions';
  const params = new URLSearchParams({
    comparisonEnabled: 'true',
    environment: 'ENVIRONMENT_ALL',
    rangeFrom: 'now-24h',
    rangeTo: 'now',
    transactionType: 'request',
  });
  return `${base}/app/apm/services/${encodeURIComponent(serviceName)}/${page}?${params.toString()}`;
}

/**
 * APM Metrics tab for matchmaking (process CPU/memory after seed).
 * Metrics Explorer (`/app/metrics/explorer`) 404s on Observability Serverless.
 */
export function kibanaMetricsUrl(kibanaBase) {
  return kibanaApmServiceUrl(kibanaBase, 'matchmaking', 'metrics');
}

export function kibanaApmTracesUrl(kibanaBase) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  const params = new URLSearchParams({
    comparisonEnabled: 'true',
    environment: 'ENVIRONMENT_ALL',
    rangeFrom: 'now-24h',
    rangeTo: 'now',
  });
  return `${base}/app/apm/traces?${params.toString()}`;
}

/** @deprecated Use kibanaMetricsUrl — Metrics Explorer 404s on Serverless. */
export function kibanaMetricsExplorerUrl(kibanaBase) {
  return kibanaMetricsUrl(kibanaBase);
}

export function kibanaRulesUrl(kibanaBase) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  return `${base}/app/observability/alerts/rules`;
}

/** NightShift AI SRE — Investigate + chat on Observability Serverless. */
export function kibanaNightshiftUrl(kibanaBase) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  return `${base}/app/nightshift`;
}

export function kibanaObservabilityCasesUrl(kibanaBase) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  return `${base}/app/observability/cases`;
}

export function kibanaObservabilityAlertsUrl(kibanaBase) {
  const base = (kibanaBase || getO11yKibanaUrl()).replace(/\/$/, '');
  return `${base}/app/observability/alerts`;
}

export const NIGHTSHIFT_DIFFERENTIATOR = {
  eyebrow: 'Why NightShift',
  title: 'Connecting data is not the same as investigating an incident',
  summary:
    'Most platforms can reach logs and metrics across tools. NightShift goes further: it investigates like a senior SRE — testing hypotheses in parallel, showing the evidence, naming what it could not verify, and proposing actions you approve.',
  howItWorks:
    'Each investigation runs a hypothesis → evidence → cause → proposed action loop. It queries logs, metrics, and traces, and can use code and runbooks through connectors you control. What it learns compounds in Cortex. NightShift never remediates without you.',
  takeaway:
    'NightShift is an AI SRE that investigates, shows its work, remembers your systems, and proposes fixes you approve — on Serverless Observability next to launch-night telemetry.',
  comparisons: [
    {
      typical: 'Connectors to every tool',
      nightshift:
        'Connectors are the input. The product is parallel hypothesis testing with a visible tree and confidence — not a single chat summary.',
    },
    {
      typical: 'AI over your telemetry',
      nightshift: 'Telemetry plus code and runbooks, in an isolated sandbox with allowlisted egress and read-only credentials.',
    },
    {
      typical: 'Ask a copilot a question',
      nightshift:
        'Automations and significant events start investigations. It separates symptoms from causes and surfaces blind spots.',
    },
    {
      typical: 'The same AI every time',
      nightshift: 'Cortex Wiki, Memory, and decision trees compound — investigations improve as your estate is learned.',
    },
  ],
};

export function kibanaSecurityUrl(section = 'alerts') {
  const base = getSecurityKibanaUrl();
  // Always pin Default space so seeded alerts (kibana.space_ids: default) are visible.
  // Custom spaces like "Security - psimkins" will not show those docs.
  const space = (import.meta.env.VITE_SECURITY_SPACE_ID || 'default').trim() || 'default';
  const prefix = `/s/${encodeURIComponent(space)}`;
  const paths = {
    alerts: '/app/security/alerts',
    cases: '/app/security/cases',
    rules: '/app/security/rules',
    overview: '/app/security/overview',
    entityAnalytics: '/app/security/entity_analytics',
    // Attack Discovery moved under Detections → Views → Attacks
    attackDiscovery: '/app/security/attacks',
    attacks: '/app/security/attacks',
  };
  return `${base}${prefix}${paths[section] || paths.alerts}`;
}

/** AlertZero Proposed actions — standalone app path (not /app/security/*, which falls through to Launchpad). */
export function kibanaAlertZeroUrl(kibanaBase) {
  const base = (kibanaBase || getSecurityKibanaUrl()).replace(/\/$/, '');
  const space = (import.meta.env.VITE_SECURITY_SPACE_ID || 'default').trim() || 'default';
  return `${base}/s/${encodeURIComponent(space)}/app/alertzero`;
}

export function getInstruqtInviteUrl() {
  return (
    import.meta.env.VITE_INSTRUQT_INVITE_URL ||
    'https://play.instruqt.com/elastic/invite/6fjbsdobn1wy'
  );
}
