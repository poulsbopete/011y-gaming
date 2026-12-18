import { useCallback, useEffect, useState } from 'react';
import {
  Moon,
  Zap,
  Search,
  CheckCircle2,
  Sparkles,
  Radar,
  Brain,
  Wrench,
  Copy,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { ModuleHeader, PrimaryCta, GhostCta, DeepLinkBar, StatCard } from './ui';
import { apiUrl } from '../lib/apiBase';
import {
  getO11yKibanaUrl,
  kibanaHostLabel,
  kibanaNightshiftUrl,
  kibanaNightshiftInvestigationUrl,
  kibanaObservabilityCasesUrl,
  kibanaObservabilityAlertsUrl,
  kibanaWorkflowsLibraryUrl,
  kibanaWorkflowUrl,
  kibanaApmServiceUrl,
  kibanaDashboardViewUrl,
  AETHER_LAUNCH_OPS_DASHBOARD_ID,
  LAUNCH_NIGHT_WORKFLOW_ID,
  NIGHTSHIFT_DIFFERENTIATOR,
} from '../lib/elastic-api';

const ENGINES = [
  {
    icon: Radar,
    name: 'Detection',
    body: 'Known-knowns (static alerts on matchmaking / auth) plus significant events — unknown patterns that cascade on launch night.',
  },
  {
    icon: Brain,
    name: 'Investigation',
    body: 'Hypothesis tree across metrics, logs, and traces. Transparent evidence, blind spots called out, confidence shown.',
  },
  {
    icon: Wrench,
    name: 'Remediation',
    body: 'Proposes Workflow / connector actions with human-in-the-loop approval — never auto-remediates without you.',
  },
];

const TALK_TRACK = [
  {
    step: 1,
    title: 'Open NightShift Investigate',
    detail: 'Ask why matchmaking queue depth spiked, or pick a suggested significant event from the launch window.',
  },
  {
    step: 2,
    title: 'Walk the hypothesis tree',
    detail: 'NightShift tests HPA ceiling, bad rollout / OOM, auth failure cascade, and session-gateway saturation against live signals.',
  },
  {
    step: 3,
    title: 'Show the work',
    detail: 'Evidence from APM auth, Launch ops board, and traces — not a black-box summary. Results mirror below from the live API.',
  },
  {
    step: 4,
    title: 'Approve a remediation path',
    detail: 'Workflow steps for scale / rollback / case update stay human-approved on Elastic Workflows.',
  },
];

const INVESTIGATION_PROMPTS = [
  'Why is matchmaking queue depth spiking during the launch window?',
  'Did auth login failures cascade into session-gateway errors?',
  'Is this a known HPA max-replicas ceiling or a significant event?',
  'What should we remediate first — scale matchmaking or roll back auth?',
];

const SEV_STYLE = {
  critical: 'text-red-300 bg-red-500/15',
  high: 'text-amber bg-amber/15',
  medium: 'text-mist bg-white/10',
  low: 'text-mist bg-white/5',
};

function relativeTime(iso) {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms)) return '';
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 48) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

function confidencePct(c) {
  if (typeof c !== 'number') return null;
  return `${Math.round(c * 100)}%`;
}

export function NightShiftLab() {
  const kibana = getO11yKibanaUrl();
  const project = kibanaHostLabel(kibana);
  const nightshiftHref = kibanaNightshiftUrl(kibana);
  const casesHref = kibanaObservabilityCasesUrl(kibana);
  const alertsHref = kibanaObservabilityAlertsUrl(kibana);
  const workflowsHref = kibanaWorkflowsLibraryUrl(kibana);
  const launchWorkflowHref = kibanaWorkflowUrl(kibana, LAUNCH_NIGHT_WORKFLOW_ID);
  const launchOpsHref = kibanaDashboardViewUrl(kibana, AETHER_LAUNCH_OPS_DASHBOARD_ID);
  const authHref = kibanaApmServiceUrl(kibana, 'auth', 'overview');
  const matchmakingHref = kibanaApmServiceUrl(kibana, 'matchmaking', 'overview');

  const [copied, setCopied] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [inbox, setInbox] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [filter, setFilter] = useState('blizzard');
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState(null);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(apiUrl(`/api/nightshift-investigations?filter=${encodeURIComponent(filter)}`));
      const body = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(body.error || `Failed to load investigations (${r.status})`);
        setInbox(null);
        return;
      }
      setInbox(body);
      const first = body.investigations?.[0]?.id;
      setSelectedId((prev) => {
        if (prev && body.investigations?.some((i) => i.id === prev)) return prev;
        return first || null;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setInbox(null);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  async function seedIncident() {
    setSeeding(true);
    setSeedMsg(null);
    try {
      const r = await fetch(apiUrl('/api/seed-nightshift-incident'), { method: 'POST' });
      const body = await r.json().catch(() => ({}));
      if (!r.ok || body.ok === false) {
        setSeedMsg(body.error || body.message || `Seed failed (${r.status})`);
        return;
      }
      setSeedMsg(body.message || 'Seeded launch incident fuel.');
    } catch (e) {
      setSeedMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setSeeding(false);
    }
  }

  async function seedInvestigations() {
    setSeeding(true);
    setSeedMsg(null);
    try {
      const fuel = await fetch(apiUrl('/api/seed-nightshift-incident'), { method: 'POST' });
      const fuelBody = await fuel.json().catch(() => ({}));
      if (!fuel.ok || fuelBody.ok === false) {
        setSeedMsg(fuelBody.error || fuelBody.message || `Incident seed failed (${fuel.status})`);
        return;
      }
      const r = await fetch(apiUrl('/api/nightshift-investigations'), { method: 'POST' });
      const body = await r.json().catch(() => ({}));
      if (!r.ok || body.ok === false) {
        setSeedMsg(body.error || body.message || `Investigation start failed (${r.status})`);
        return;
      }
      setSeedMsg(body.message || 'Started Blizzard NightShift investigations.');
      setFilter('blizzard');
      await loadInbox();
    } catch (e) {
      setSeedMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setSeeding(false);
    }
  }

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return undefined;
    }
    let cancelled = false;
    setDetailLoading(true);
    (async () => {
      try {
        const r = await fetch(
          apiUrl(`/api/nightshift-investigations?id=${encodeURIComponent(selectedId)}`),
        );
        const body = await r.json().catch(() => ({}));
        if (cancelled) return;
        if (!r.ok) {
          setDetail(null);
          return;
        }
        setDetail(body.investigation || null);
      } catch {
        if (!cancelled) setDetail(null);
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  async function copyPrompt(text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }

  const severity = inbox?.severity || { critical: 0, high: 0, medium: 0, low: 0 };
  const investigations = inbox?.investigations || [];

  return (
    <div>
      <ModuleHeader
        eyebrow="AI SRE · open here"
        title="NightShift — Blizzard’s AI SRE"
        subtitle="Start the talk here. NightShift watches Observability for significant events, investigates with a transparent hypothesis tree, and proposes remediations you approve. Pair with AlertZero on Security (next tab) for the same launch window via CPS. Inbox below defaults to Blizzard investigations."
        actions={
          <div className="flex flex-wrap gap-3">
            <PrimaryCta href={nightshiftHref}>
              <Moon className="w-4 h-4" /> Open NightShift
            </PrimaryCta>
            <GhostCta onClick={seedInvestigations} disabled={seeding}>
              {seeding ? 'Seeding…' : 'Seed Blizzard investigations'}
            </GhostCta>
            <GhostCta onClick={seedIncident} disabled={seeding}>
              Seed launch incident
            </GhostCta>
            <GhostCta onClick={loadInbox} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </GhostCta>
          </div>
        }
      >
        <DeepLinkBar
          label="Observability"
          links={[
            { href: nightshiftHref, label: 'NightShift', primary: true },
            { href: alertsHref, label: 'Alerts' },
            { href: casesHref, label: 'Cases' },
            { href: workflowsHref, label: 'Workflows' },
            { href: launchOpsHref, label: 'Launch ops' },
          ]}
        />
      </ModuleHeader>

      {error && (
        <p className="mb-6 text-sm text-amber border border-amber/30 rounded-md px-4 py-3 flex gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {error}{' '}
            <a href={nightshiftHref} target="_blank" rel="noopener noreferrer" className="text-cyan hover:text-amber">
              Open NightShift →
            </a>
          </span>
        </p>
      )}

      {seedMsg && (
        <p className="mb-6 text-sm text-cyan border border-cyan/30 rounded-md px-4 py-3">{seedMsg}</p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Critical" value={loading ? '…' : String(severity.critical)} accent="amber" />
        <StatCard label="High" value={loading ? '…' : String(severity.high)} accent="amber" />
        <StatCard label="Medium" value={loading ? '…' : String(severity.medium)} />
        <StatCard label="Low" value={loading ? '…' : String(severity.low)} />
      </div>

      <div className="grid lg:grid-cols-5 gap-4 mb-10">
        <div className="lg:col-span-2 rounded-xl border border-white/10 bg-arena-elevated/80 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-fog flex items-center gap-2">
              <Moon className="w-4 h-4 text-cyan" /> Investigation inbox
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter((f) => (f === 'blizzard' ? 'all' : 'blizzard'))}
                className="text-[10px] uppercase tracking-wider text-cyan hover:text-amber"
              >
                {filter === 'blizzard' ? 'Blizzard only' : 'Show all'}
              </button>
              <span className="text-[10px] uppercase tracking-wider text-mist">
                {loading
                  ? 'Loading…'
                  : `${investigations.length}${inbox?.blizzardCount != null ? ` / ${inbox.allCount}` : ''}`}
              </span>
            </div>
          </div>
          {!loading && investigations.length === 0 && (
            <p className="p-4 text-sm text-mist">
              No NightShift investigations yet. Open Investigate and ask a launch-night question.
            </p>
          )}
          <ul className="divide-y divide-white/8 max-h-[28rem] overflow-y-auto">
            {investigations.map((item) => {
              const active = selectedId === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left px-4 py-3 transition-colors ${
                      active ? 'bg-cyan/10' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded ${
                          SEV_STYLE[item.severity] || SEV_STYLE.medium
                        }`}
                      >
                        {item.severity}
                      </span>
                      <span className="text-[10px] uppercase tracking-wide text-mist">
                        {item.runStatus || item.status}
                      </span>
                      <span className="text-[10px] text-mist ml-auto">{relativeTime(item.updatedAt)}</span>
                    </div>
                    <p className="text-sm text-fog font-medium leading-snug">{item.title}</p>
                    {item.summary ? (
                      <p className="text-xs text-mist mt-1 line-clamp-2">{item.summary}</p>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="lg:col-span-3 rounded-xl border border-cyan/30 bg-arena-elevated/80 p-5 flex flex-col min-h-[22rem]">
          {detailLoading && <p className="text-sm text-mist">Loading investigation…</p>}
          {!detailLoading && !detail && (
            <p className="text-sm text-mist">Select an investigation to see verdict, impact, and hypotheses.</p>
          )}
          {!detailLoading && detail && (
            <>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-fog">{detail.title}</h3>
                  <p className="text-xs text-mist mt-1">
                    Updated {relativeTime(detail.updatedAt)}
                    {detail.createdAt
                      ? ` · started ${new Date(detail.createdAt).toLocaleString()}`
                      : ''}
                  </p>
                </div>
                <a
                  href={
                    detail.href ||
                    kibanaNightshiftInvestigationUrl(kibana, detail.id) ||
                    nightshiftHref
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1.5 text-xs text-cyan hover:text-amber"
                >
                  Open in NightShift <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded bg-cyan/15 text-cyan">
                  {detail.status || 'open'}
                </span>
                <span
                  className={`text-[10px] uppercase tracking-wide px-2 py-0.5 rounded ${
                    SEV_STYLE[detail.severity] || SEV_STYLE.medium
                  }`}
                >
                  {detail.severity}
                </span>
                {detail.runStatus ? (
                  <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded bg-white/10 text-mist">
                    run: {detail.runStatus}
                  </span>
                ) : null}
              </div>

              {detail.trigger ? (
                <div className="mb-4 rounded-md border border-white/10 bg-arena/60 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-mist mb-1">Trigger — question</p>
                  <p className="text-sm text-fog">{detail.trigger}</p>
                </div>
              ) : null}

              {detail.summary ? (
                <div className="mb-4">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-mist mb-1">What’s happened</p>
                  <p className="text-sm text-fog whitespace-pre-line leading-relaxed">{detail.summary}</p>
                </div>
              ) : null}

              {detail.verdict ? (
                <div className="mb-4 border-l-2 border-cyan/50 pl-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-cyan mb-1">Verdict</p>
                  <p className="text-sm text-fog whitespace-pre-line leading-relaxed">{detail.verdict}</p>
                </div>
              ) : null}

              {detail.impact?.summary ? (
                <div className="mb-4">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-mist mb-1">Impact</p>
                  <p className="text-sm text-fog whitespace-pre-line leading-relaxed">{detail.impact.summary}</p>
                </div>
              ) : null}

              {Array.isArray(detail.hypotheses) && detail.hypotheses.length > 0 ? (
                <div className="mt-auto">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-mist mb-2">Hypotheses</p>
                  <ul className="space-y-2">
                    {detail.hypotheses.map((h) => (
                      <li
                        key={h.candidate}
                        className="rounded-md border border-white/10 px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium text-fog">{h.candidate}</p>
                          <div className="flex items-center gap-2 shrink-0">
                            {confidencePct(h.confidence) ? (
                              <span className="text-[10px] font-mono text-cyan">{confidencePct(h.confidence)}</span>
                            ) : null}
                            <span className="text-[10px] uppercase tracking-wide text-mist">{h.status}</span>
                          </div>
                        </div>
                        {h.reason ? (
                          <p className="text-xs text-mist mt-1 line-clamp-3 whitespace-pre-line">{h.reason}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-cyan/30 bg-arena-elevated/80 p-5 mb-8">
        <p className="text-[10px] uppercase tracking-[0.16em] text-cyan mb-2">Demo incident</p>
        <h3 className="font-display text-lg font-bold text-fog">
          Matchmaking saturation + auth failure cascade
        </h3>
        <p className="text-sm text-mist mt-2 max-w-2xl leading-relaxed">
          Known-known: HPA at max replicas on matchmaking. Significant event: new error pattern on auth that
          cascades into session-gateway. NightShift separates symptom from cause, then proposes a Workflow path
          you approve. Seed Blizzard OTLP into this project so investigations find matchmaking / auth telemetry.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href={authHref} target="_blank" rel="noopener noreferrer" className="text-xs text-cyan hover:text-amber">
            APM auth →
          </a>
          <a
            href={matchmakingHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-cyan hover:text-amber"
          >
            APM matchmaking →
          </a>
          <a
            href={launchOpsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-cyan hover:text-amber"
          >
            Launch ops board →
          </a>
          <a
            href={launchWorkflowHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-cyan hover:text-amber"
          >
            Launch-night workflow →
          </a>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6 mb-10">
        {ENGINES.map(({ icon: Icon, name, body }) => (
          <div key={name} className="border-t border-white/12 pt-4">
            <Icon className="w-5 h-5 text-cyan mb-3" strokeWidth={1.5} />
            <h3 className="font-display text-base font-bold text-fog mb-2">{name}</h3>
            <p className="text-sm text-mist leading-relaxed">{body}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mb-10">
        <div className="rounded-xl border border-white/10 bg-arena-elevated/80 p-5">
          <h3 className="font-display text-sm font-bold text-fog flex items-center gap-2 mb-4">
            <Zap className="w-4 h-4 text-amber" /> Talk track
          </h3>
          <ol className="space-y-4">
            {TALK_TRACK.map((item) => (
              <li key={item.step} className="flex gap-3">
                <span className="w-7 h-7 rounded-full bg-cyan/15 text-cyan text-xs font-bold flex items-center justify-center shrink-0">
                  {item.step}
                </span>
                <div>
                  <p className="text-sm font-medium text-fog">{item.title}</p>
                  <p className="text-xs text-mist mt-0.5 leading-relaxed">{item.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="rounded-xl border border-white/10 bg-arena-elevated/80 p-5">
          <h3 className="font-display text-sm font-bold text-fog flex items-center gap-2 mb-2">
            <Search className="w-4 h-4 text-cyan" /> Investigation prompts
          </h3>
          <p className="text-xs text-mist mb-4">Copy into NightShift Investigate or chat.</p>
          <ul className="space-y-2">
            {INVESTIGATION_PROMPTS.map((prompt) => (
              <li key={prompt}>
                <button
                  type="button"
                  onClick={() => copyPrompt(prompt)}
                  className="w-full text-left p-3 rounded-md border border-white/10 hover:border-cyan/40 hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm text-fog leading-snug">{prompt}</span>
                    {copied === prompt ? (
                      <CheckCircle2 className="w-4 h-4 text-cyan shrink-0 mt-0.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-mist shrink-0 mt-0.5" />
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-xl border border-cyan/25 bg-arena-elevated/80 p-5 mb-6">
        <p className="text-[10px] uppercase tracking-[0.16em] text-cyan mb-2">
          {NIGHTSHIFT_DIFFERENTIATOR.eyebrow}
        </p>
        <h3 className="font-display text-lg font-bold text-fog flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-cyan shrink-0" />
          {NIGHTSHIFT_DIFFERENTIATOR.title}
        </h3>
        <p className="text-sm text-mist mt-3 leading-relaxed max-w-3xl">
          {NIGHTSHIFT_DIFFERENTIATOR.summary}
        </p>
        <p className="text-sm text-fog mt-3 leading-relaxed max-w-3xl border-l-2 border-cyan/50 pl-3">
          {NIGHTSHIFT_DIFFERENTIATOR.howItWorks}
        </p>
        <p className="text-sm font-medium text-fog mt-4 mb-4 max-w-3xl">
          {NIGHTSHIFT_DIFFERENTIATOR.takeaway}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-white/12 text-[10px] text-mist uppercase tracking-wide">
                <th className="py-2 pr-4 font-semibold w-[38%]">What many platforms emphasize</th>
                <th className="py-2 font-semibold">What NightShift delivers</th>
              </tr>
            </thead>
            <tbody>
              {NIGHTSHIFT_DIFFERENTIATOR.comparisons.map((row) => (
                <tr key={row.typical} className="border-b border-white/8 align-top">
                  <td className="py-3 pr-4 text-mist">{row.typical}</td>
                  <td className="py-3 text-fog">{row.nightshift}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-mist/70">
        Live results from {inbox?.project || project} ·{' '}
        <a href={nightshiftHref} target="_blank" rel="noopener noreferrer" className="text-cyan hover:text-amber">
          /app/nightshift
        </a>
      </p>
    </div>
  );
}
