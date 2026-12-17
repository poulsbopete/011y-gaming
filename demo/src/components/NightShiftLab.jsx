import { useState } from 'react';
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
} from 'lucide-react';
import { ModuleHeader, PrimaryCta, GhostCta, DeepLinkBar, StatCard } from './ui';
import {
  getO11yKibanaUrl,
  kibanaHostLabel,
  kibanaNightshiftUrl,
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
    detail: 'Evidence from APM auth, Launch ops board, and traces — not a black-box summary.',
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

  async function copyPrompt(text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div>
      <ModuleHeader
        eyebrow="AI SRE"
        title="NightShift on launch night"
        subtitle="Elastic’s AI SRE coworker — detect known alerts and significant events, investigate with a transparent hypothesis tree, then propose remediations you approve. Same Observability project as Blizzard launch-night telemetry."
        actions={
          <div className="flex flex-wrap gap-3">
            <PrimaryCta href={nightshiftHref}>
              <Moon className="w-4 h-4" /> Open NightShift
            </PrimaryCta>
            <GhostCta href={launchWorkflowHref}>
              Launch-night workflow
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <StatCard label="Engines" value="3" trend="Detect · investigate · remediate" />
        <StatCard label="Human in loop" value="Always" accent="amber" trend="No silent remediations" />
        <StatCard
          label="Launch services"
          value="4"
          href={matchmakingHref}
          trend="matchmaking · auth · session · store"
        />
        <StatCard label="Project" value={project.split('-').slice(-1)[0] || 'o11y'} trend={project} href={kibana} />
      </div>

      <div className="rounded-xl border border-cyan/30 bg-arena-elevated/80 p-5 mb-8">
        <p className="text-[10px] uppercase tracking-[0.16em] text-cyan mb-2">Demo incident</p>
        <h3 className="font-display text-lg font-bold text-fog">
          Matchmaking saturation + auth failure cascade
        </h3>
        <p className="text-sm text-mist mt-2 max-w-2xl leading-relaxed">
          Known-known: HPA at max replicas on matchmaking. Significant event: new error pattern on auth that
          cascades into session-gateway. NightShift separates symptom from cause, then proposes a Workflow path
          you approve.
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
        NightShift lives on Observability Serverless ·{' '}
        <a href={nightshiftHref} target="_blank" rel="noopener noreferrer" className="text-cyan hover:text-amber">
          {project}/app/nightshift
        </a>
      </p>
    </div>
  );
}
