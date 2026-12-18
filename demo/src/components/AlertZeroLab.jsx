import { useState } from 'react';
import {
  Shield,
  Radar,
  Search,
  Wrench,
  Crosshair,
  Link2,
  Moon,
  Sparkles,
} from 'lucide-react';
import { ModuleHeader, PrimaryCta, GhostCta, DeepLinkBar } from './ui';
import {
  kibanaSecurityUrl,
  getSecurityKibanaUrl,
  kibanaNightshiftUrl,
  getO11yKibanaUrl,
  kibanaObservabilityCasesUrl,
} from '../lib/elastic-api';
import { apiUrl } from '../lib/apiBase';

const WATCHES = [
  {
    icon: Radar,
    name: 'Triage',
    body: 'Classify launch-night fraud alerts — credential stuffing, multi-account, stolen checkout — true vs false positive with confidence.',
  },
  {
    icon: Search,
    name: 'Hunt',
    body: 'Search for attack patterns that static rules miss during the launch surge.',
  },
  {
    icon: Wrench,
    name: 'Detection',
    body: 'Tune noisy rules and close coverage gaps so the SOC queue stays actionable.',
  },
  {
    icon: Crosshair,
    name: 'Forensics',
    body: 'Rebuild the host / entity timeline and propose isolate or kill-process — human approved.',
  },
];

const COMPARISON = [
  {
    dimension: 'Role',
    nightshift: 'AI SRE coworker',
    alertzero: 'AI SOC coworker',
  },
  {
    dimension: 'Project',
    nightshift: 'Observability Serverless',
    alertzero: 'Security Serverless',
  },
  {
    dimension: 'Launch-night job',
    nightshift: 'Why matchmaking / auth / session broke',
    alertzero: 'Credential stuffing & payment fraud triage',
  },
  {
    dimension: 'Output',
    nightshift: 'Hypothesis tree → remediation you approve',
    alertzero: 'Worker proposals → isolate / close / tune',
  },
  {
    dimension: 'Bridge',
    nightshift: 'CPS reads Security alerts when linked',
    alertzero: 'CPS + O11Y cases for the same window',
  },
];

/** AlertZero UI when enabled; Alerts inbox is the reliable Serverless deep link. */
function alertZeroHref() {
  const base = getSecurityKibanaUrl().replace(/\/$/, '');
  const space = (import.meta.env.VITE_SECURITY_SPACE_ID || 'default').trim() || 'default';
  // Prefer Alerts — AlertZero Workers operate on the Security alert queue.
  return `${base}/s/${encodeURIComponent(space)}/app/security/alerts`;
}

export function AlertZeroLab() {
  const o11y = getO11yKibanaUrl();
  const nightshiftHref = kibanaNightshiftUrl(o11y);
  const o11yCasesHref = kibanaObservabilityCasesUrl(o11y);
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState(null);

  async function seedFraud() {
    setSeeding(true);
    setSeedMsg(null);
    try {
      const r = await fetch(apiUrl('/api/seed-fraud'), { method: 'POST' });
      const body = await r.json().catch(() => ({}));
      if (!r.ok || body.ok === false) {
        setSeedMsg(body.error || body.message || `Seed failed (${r.status})`);
        return;
      }
      setSeedMsg(body.message || 'Seeded Security fraud alerts for AlertZero triage.');
    } catch (e) {
      setSeedMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div>
      <ModuleHeader
        eyebrow="AI SOC"
        title="AlertZero on launch night"
        subtitle="Elastic’s AI SOC layer on Security Serverless — Workers triage, hunt, tune, and investigate fraud while NightShift handles the SRE path on Observability. Same launch window, bridged by CPS."
        actions={
          <div className="flex flex-wrap gap-3">
            <PrimaryCta href={alertZeroHref()}>
              <Shield className="w-4 h-4" /> Open AlertZero
            </PrimaryCta>
            <GhostCta onClick={seedFraud} disabled={seeding}>
              {seeding ? 'Seeding…' : 'Seed fraud alerts'}
            </GhostCta>
          </div>
        }
      >
        <div className="space-y-3">
          <DeepLinkBar
            label="Security"
            links={[
              { href: alertZeroHref(), label: 'Alerts (AlertZero)', primary: true },
              { href: kibanaSecurityUrl('cases'), label: 'Cases' },
              { href: kibanaSecurityUrl('attacks'), label: 'Attacks' },
              { href: kibanaSecurityUrl('entityAnalytics'), label: 'Entity analytics' },
            ]}
          />
          <DeepLinkBar
            label="Observability"
            links={[
              { href: nightshiftHref, label: 'NightShift' },
              { href: o11yCasesHref, label: 'Cases (CPS)' },
            ]}
          />
        </div>
      </ModuleHeader>

      {seedMsg && (
        <p className="mb-6 text-sm text-amber border border-amber/30 rounded-md px-4 py-3">
          {seedMsg}{' '}
          <a
            href={kibanaSecurityUrl('alerts')}
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan hover:text-amber"
          >
            Open Alerts →
          </a>
        </p>
      )}

      <div className="rounded-xl border border-amber/30 bg-arena-elevated/80 p-5 mb-8">
        <p className="text-[10px] uppercase tracking-[0.16em] text-amber mb-2">Demo incident</p>
        <h3 className="font-display text-lg font-bold text-fog">
          Credential stuffing + payment fraud on launch night
        </h3>
        <p className="text-sm text-mist mt-2 max-w-2xl leading-relaxed">
          Seed Security alerts, let AlertZero Workers triage the queue, then correlate auth failure spikes
          with NightShift on Observability via CPS — not A2A.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-cyan">
            <Link2 className="w-3.5 h-3.5" /> CPS → Security project
          </span>
          <span className="inline-flex items-center gap-1.5 text-mist">
            <Moon className="w-3.5 h-3.5" /> Pair with NightShift investigations
          </span>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        {WATCHES.map(({ icon: Icon, name, body }) => (
          <div key={name} className="border-t border-white/12 pt-4">
            <Icon className="w-5 h-5 text-amber mb-3" strokeWidth={1.5} />
            <h3 className="font-display text-base font-bold text-fog mb-2">{name}</h3>
            <p className="text-sm text-mist leading-relaxed">{body}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-cyan/25 bg-arena-elevated/80 p-5 mb-6">
        <p className="text-[10px] uppercase tracking-[0.16em] text-cyan mb-2">Dual AI on one launch</p>
        <h3 className="font-display text-lg font-bold text-fog flex items-center gap-2 mb-4">
          <Sparkles className="w-4 h-4 text-cyan" /> NightShift vs AlertZero
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-white/12 text-[10px] text-mist uppercase tracking-wide">
                <th className="py-2 pr-4 font-semibold w-[22%]">Dimension</th>
                <th className="py-2 pr-4 font-semibold">NightShift</th>
                <th className="py-2 font-semibold">AlertZero</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr key={row.dimension} className="border-b border-white/8 align-top">
                  <td className="py-3 pr-4 text-mist">{row.dimension}</td>
                  <td className="py-3 pr-4 text-fog">{row.nightshift}</td>
                  <td className="py-3 text-fog">{row.alertzero}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-mist/70">
        AlertZero Workers triage the Security alert queue ·{' '}
        <a href={alertZeroHref()} target="_blank" rel="noopener noreferrer" className="text-cyan hover:text-amber">
          {getSecurityKibanaUrl().replace(/^https?:\/\//, '').split('.')[0]}/app/security/alerts
        </a>
      </p>
    </div>
  );
}
