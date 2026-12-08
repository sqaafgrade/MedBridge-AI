'use client';
import { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  Boxes,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Hospital,
  LockKeyhole,
  Menu,
  PackageCheck,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { Brand } from './brand';
import { NetworkGraph } from './network';
import type { WorkspacePayload } from '@/lib/services/workspace';
import { money, number, date } from '@/lib/format';

const EASE = [0.22, 1, 0.36, 1] as const;
const VIEWPORT = { once: true, amount: 0.14 } as const;
const MotionLink = motion.create(Link);

function reveal(delay = 0, y = 22) {
  return {
    initial: { opacity: 0, y },
    whileInView: { opacity: 1, y: 0 },
    viewport: VIEWPORT,
    transition: { duration: 0.58, delay, ease: EASE },
  };
}

export function Landing({ data }: { data: WorkspacePayload }) {
  const [step, setStep] = useState(0),
    [menu, setMenu] = useState(false);
  const { network, analytics, redistribution } = data;
  const risk = analytics.baseline.risks.find((r) => r.id === 'fac-a:med-x')!;
  const steps = [
    {
      title: 'Anticipate the gap',
      text: `Facility A holds ${risk.onHand} units of Medicine X. Historical consumption projects the first unmet demand on ${date(risk.stockoutDate)}.`,
      tag: 'Forecasted, with evidence',
      icon: Activity,
    },
    {
      title: 'Find a safer balance',
      text: `The batch-aware engine finds ${redistribution.selected.filter((c) => c.medicineId === 'med-x' && c.receiver === 'fac-a').length} feasible Medicine X allocations, checking donor reserves, transport and remaining shelf life.`,
      tag: 'Feasibility verified',
      icon: ScanLine,
    },
    {
      title: 'Coordinate with confidence',
      text: 'Review the recommendation, obtain separate donor and receiver approvals, then simulate dispatch and receipt in an isolated rehearsal.',
      tag: 'Human authorization, always',
      icon: PackageCheck,
    },
  ];
  const StepIcon = steps[step].icon;
  return (
    <MotionConfig reducedMotion="user">
      <div className="landing">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <header className="marketing-nav">
          <div className="marketing-nav-inner">
            <Brand />
            <nav
              aria-label="Main navigation"
              className={menu ? 'marketing-links open' : 'marketing-links'}
            >
              <a href="#platform" onClick={() => setMenu(false)}>
                Platform
              </a>
              <a href="#workflow" onClick={() => setMenu(false)}>
                How it works
              </a>
              <a href="#impact" onClick={() => setMenu(false)}>
                Impact
              </a>
              <Link href="/login" onClick={() => setMenu(false)}>
                Sign in
              </Link>
            </nav>
            <Link className="btn btn-dark nav-cta" href="/demo">
              Explore the platform <ArrowUpRight size={16} />
            </Link>
            <button
              className="icon-button mobile-toggle"
              aria-label={menu ? 'Close menu' : 'Open menu'}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={menu ? 'close' : 'open'}
                  style={{ display: 'inline-flex' }}
                  initial={{ opacity: 0, rotate: -45, scale: 0.8 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 45, scale: 0.8 }}
                  transition={{ duration: 0.18, ease: EASE }}
                >
                  {menu ? <X /> : <Menu />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </header>
        <main id="main">
          <section className="hero section-wrap">
            <motion.div
              className="hero-copy"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              <motion.div
                className="eyebrow"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.05, ease: EASE }}
              >
                <span className="tiny-line">
                  <Activity size={14} />
                </span>
                HEALTHCARE SUPPLY INTELLIGENCE
              </motion.div>
              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.12, ease: EASE }}
              >
                Essential medicines.
                <br />
                Available when
                <br />
                <span>they matter.</span>
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.52, delay: 0.2, ease: EASE }}
              >
                See shortages before they happen. Connect surplus to need. Make every medicine count
                across your healthcare network.
              </motion.p>
              <motion.div
                className="hero-actions"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.28, ease: EASE }}
              >
                <Link className="btn btn-dark" href="/login">
                  <GoogleMark />
                  Continue with Google
                </Link>
                <Link className="text-link" href="/demo">
                  Explore demo <ChevronRight size={17} />
                </Link>
              </motion.div>
              <motion.div
                className="hero-footnote"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.36, ease: EASE }}
              >
                <ShieldCheck size={16} /> Explainable intelligence. Human-led decisions.
              </motion.div>
            </motion.div>
            <motion.div
              className="hero-visual"
              initial={{ opacity: 0, y: 26, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.15, ease: EASE }}
            >
              <div className="visual-top">
                <span className="window-dots">
                  <i />
                  <i />
                  <i />
                </span>
                <span>NETWORK INTELLIGENCE</span>
                <span className="simulation-pill">SIMULATION</span>
              </div>
              <div className="hero-network-header">
                <div>
                  <span className="overline">WESTERN REGION</span>
                  <h3>A connected view. A better decision.</h3>
                </div>
                <span className="date-pill">30-day horizon</span>
              </div>
              <NetworkGraph
                network={network}
                risks={analytics.baseline.risks}
                candidates={
                  step === 0 ? redistribution.selected : redistribution.selected.slice(0, step * 3)
                }
              />
              <motion.div
                className="floating-alert"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.35, ease: EASE }}
              >
                <span className="alert-icon">
                  <Activity size={18} />
                </span>
                <div>
                  <strong>Medicine X · Facility A</strong>
                  <small>Projected shortage in {risk.daysRemaining} days</small>
                </div>
                <span className="badge critical">Review</span>
              </motion.div>
              <div className="visual-stats">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.3, ease: EASE }}
                >
                  <strong>{network.facilities.length}</strong>
                  <span>Connected facilities</span>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.38, ease: EASE }}
                >
                  <strong>{number(analytics.impact.unmetUnitsAvoided)}</strong>
                  <span>Unmet units avoidable*</span>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.46, ease: EASE }}
                >
                  <strong>{money(analytics.impact.expiryValuePotentiallySaved)}</strong>
                  <span>Potential expiry savings*</span>
                </motion.div>
              </div>
              <p className="visual-caption">
                *Modeled potential from synthetic records. No real transfers or patient outcomes.
              </p>
            </motion.div>
          </section>
          <div className="principle-strip">
            <motion.div className="section-wrap" {...reveal(0, 14)}>
              <motion.span {...reveal(0.05, 10)}>
                <Activity />
                Predict shortages
              </motion.span>
              <i />
              <motion.span {...reveal(0.13, 10)}>
                <Boxes />
                Prevent waste
              </motion.span>
              <i />
              <motion.span {...reveal(0.21, 10)}>
                <Hospital />
                Protect availability
              </motion.span>
              <motion.small {...reveal(0.28, 10)}>
                One connected intelligence layer.
              </motion.small>
            </motion.div>
          </div>
          <section className="problem-section section-wrap" id="platform">
            <motion.div className="section-heading" {...reveal(0)}>
              <span className="eyebrow">THE PROBLEM ISN’T ALWAYS SUPPLY</span>
              <h2>
                It’s what your network
                <br />
                can’t see.
              </h2>
            </motion.div>
            <motion.div className="problem-copy" {...reveal(0.12)}>
              <p>
                A critical medicine can be running out at one facility while the same medicine sits
                unused, approaching expiry, just a few kilometres away.
              </p>
              <p>
                MedBridge AI brings demand, inventory, expiry and logistics into one decision
                workflow—so your team can act while there’s still time.
              </p>
              <motion.div className="inline-note" {...reveal(0.22, 14)}>
                <CheckCircle2 size={20} /> Built for coordinators. Grounded in facility-level
                evidence.
              </motion.div>
            </motion.div>
          </section>
          <section className="capabilities section-wrap">
            <motion.div className="section-heading horizontal" {...reveal(0)}>
              <div>
                <span className="eyebrow">FIVE ENGINES. ONE CONNECTED WORKFLOW.</span>
                <h2>
                  From fragmented stock
                  <br />
                  to shared intelligence.
                </h2>
              </div>
              <p>
                Deterministic calculations at the core.
                <br />
                AI that explains the evidence.
              </p>
            </motion.div>
            <div className="engine-grid">
              {[
                {
                  icon: Activity,
                  title: 'See the shortage ahead',
                  text: 'Daily consumption forecasting, usable stock and confirmed receipts reveal emerging supply gaps.',
                  link: 'risks',
                  label: 'Stockout intelligence',
                },
                {
                  icon: Clock3,
                  title: 'Give every batch a future',
                  text: 'FEFO simulation identifies units unlikely to be consumed before expiry—and where they could help.',
                  link: 'expiry',
                  label: 'Expiry intelligence',
                },
                {
                  icon: Truck,
                  title: 'Move surplus toward need',
                  text: 'Rank feasible allocations after checking donor reserves, shelf life, cold chain and arrival times.',
                  link: 'redistribution',
                  label: 'Smart redistribution',
                },
                {
                  icon: Boxes,
                  title: 'Buy what’s still needed',
                  text: 'Plan residual demand around supplier lead times, pack sizes, existing inbound and your budget.',
                  link: 'procurement',
                  label: 'Procurement planning',
                },
                {
                  icon: BrainCircuit,
                  title: 'Understand every decision',
                  text: 'Trace recommendations to verified inputs, explicit assumptions and operational constraints.',
                  link: 'intelligence',
                  label: 'AI decision intelligence',
                },
              ].map(({ icon: Icon, ...item }, i) => (
                <MotionLink
                  href={'/demo/' + item.link}
                  className="engine"
                  key={item.title}
                  initial={{ opacity: 0, y: 26, scale: 0.985 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={VIEWPORT}
                  transition={{ duration: 0.55, delay: i * 0.08, ease: EASE }}
                  whileHover={{ x: -2, y: -3, transition: { duration: 0.18, ease: EASE } }}
                >
                  <span className="engine-number">
                    0{i + 1} <ArrowUpRight size={21} />
                  </span>
                  <span className="engine-icon">
                    <Icon size={23} />
                  </span>
                  <span className="engine-label">{item.label}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                  <span className="engine-explore">
                    Explore capability <ChevronRight size={16} />
                  </span>
                </MotionLink>
              ))}
            </div>
          </section>
          <section className="workflow-section" id="workflow">
            <div className="section-wrap workflow-layout">
              <motion.div {...reveal(0)}>
                <span className="eyebrow">INTELLIGENCE THAT LEADS TO ACTION</span>
                <h2>
                  A shortage spotted.
                  <br />A connection made.
                  <br />
                  <span>A better balance.</span>
                </h2>
                <p>
                  Follow a reproducible Medicine X scenario across fictional facilities A and B.
                </p>
                <div
                  className="workflow-tabs"
                  role="tablist"
                  aria-label="Supply intelligence workflow"
                >
                  {steps.map((s, i) => (
                    <motion.button
                      key={s.title}
                      role="tab"
                      id={`workflow-tab-${i}`}
                      aria-controls="workflow-panel"
                      tabIndex={step === i ? 0 : -1}
                      aria-selected={step === i}
                      onClick={() => setStep(i)}
                      onKeyDown={(event) => {
                        const next =
                          event.key === 'ArrowRight' || event.key === 'ArrowDown'
                            ? (i + 1) % steps.length
                            : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
                              ? (i + steps.length - 1) % steps.length
                              : event.key === 'Home'
                                ? 0
                                : event.key === 'End'
                                  ? steps.length - 1
                                  : null;
                        if (next !== null) {
                          event.preventDefault();
                          setStep(next);
                          document.getElementById(`workflow-tab-${next}`)?.focus();
                        }
                      }}
                      className={step === i ? 'active' : ''}
                      {...reveal(0.08 + i * 0.07, 14)}
                    >
                      <span>{i + 1}</span>
                      {s.title}
                      <ChevronRight size={16} />
                    </motion.button>
                  ))}
                </div>
                <Link href="/lab" className="text-link">
                  Run the interactive rehearsal <ChevronRight size={16} />
                </Link>
              </motion.div>
              <motion.div
                className="walkthrough-panel"
                role="tabpanel"
                id="workflow-panel"
                aria-labelledby={`workflow-tab-${step}`}
                initial={{ opacity: 0, y: 28, scale: 0.985 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={VIEWPORT}
                transition={{ duration: 0.6, delay: 0.12, ease: EASE }}
              >
                <div className="walkthrough-top">
                  <span>
                    <Sparkles size={16} /> SYNTHETIC SCENARIO
                  </span>
                  <span>0{step + 1} / 03</span>
                </div>
                <div className="walkthrough-nodes">
                  <div className={step === 0 ? 'facility-box problem' : 'facility-box'}>
                    <Hospital />
                    <strong>Facility A</strong>
                    <span>{risk.onHand} units · shortage risk</span>
                  </div>
                  <div className={'moving-package step-' + step}>
                    <div className="package-path" />
                    <PackageCheck />
                  </div>
                  <div className="facility-box">
                    <Hospital />
                    <strong>Facility B</strong>
                    <span>
                      {number(
                        network.batches
                          .filter((b) => b.facilityId === 'fac-b' && b.medicineId === 'med-x')
                          .reduce((s, b) => s + b.onHand, 0),
                      )}{' '}
                      units · usable surplus
                    </span>
                  </div>
                </div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={step}
                    className="walkthrough-evidence"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25, ease: EASE }}
                  >
                    <StepIcon size={23} />
                    <h3>{steps[step].title}</h3>
                    <p>{steps[step].text}</p>
                    <span className="badge stable">
                      <Check size={14} />
                      {steps[step].tag}
                    </span>
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </div>
          </section>
          <section className="impact-section section-wrap" id="impact">
            <motion.div {...reveal(0)}>
              <span className="eyebrow">MEASURED POSSIBILITIES, HONESTLY PRESENTED</span>
              <h2>
                Make the potential
                <br />
                impact visible.
              </h2>
              <p>
                Compare no action with feasible redistribution using the same clock, demand model
                and inventory records.
              </p>
              <Link href="/demo/reports" className="text-link">
                Inspect the evidence <ChevronRight size={17} />
              </Link>
            </motion.div>
            <div className="impact-numbers">
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.975 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={VIEWPORT}
                transition={{ duration: 0.55, delay: 0.06, ease: EASE }}
              >
                <strong>{number(analytics.impact.shortageDaysAvoided)}</strong>
                <span>Projected shortage-days avoidable</span>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.975 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={VIEWPORT}
                transition={{ duration: 0.55, delay: 0.16, ease: EASE }}
              >
                <strong>{number(analytics.impact.expiryUnitsPotentiallySaved)}</strong>
                <span>Units potentially saved from expiry</span>
              </motion.div>
              <motion.p {...reveal(0.24, 12)}>
                Calculated from the seeded network as of {date(network.asOf)}. Potential outcomes
                are estimates, never claims of real healthcare impact.
              </motion.p>
            </div>
          </section>
          <section className="trust-section section-wrap">
            <motion.div className="trust-title" {...reveal(0)}>
              <LockKeyhole />
              <h2>Trust is part of the architecture.</h2>
              <p>Designed for the realities of healthcare operations.</p>
            </motion.div>
            <div className="trust-grid">
              <motion.div {...reveal(0.06)}>
                <ShieldCheck />
                <h3>Authorized by people</h3>
                <p>
                  Google-only sign-in, explicitly provisioned roles and separate facility approvals.
                </p>
              </motion.div>
              <motion.div {...reveal(0.15)}>
                <ScanLine />
                <h3>Verifiable by design</h3>
                <p>Batch-level evidence, historical backtesting and an append-only audit trail.</p>
              </motion.div>
              <motion.div {...reveal(0.24)}>
                <BrainCircuit />
                <h3>Resilient intelligence</h3>
                <p>
                  Server-side Gemini explanations with a deterministic fallback. Core analytics stay
                  available.
                </p>
              </motion.div>
            </div>
            <motion.div className="tech-line" {...reveal(0.28, 12)}>
              NEXT.JS <span>·</span> POSTGRESQL <span>·</span> FIREBASE <span>·</span> GEMINI{' '}
              <span>·</span> DRIZZLE
            </motion.div>
          </section>
          <motion.section
            className="final-cta section-wrap"
            initial={{ opacity: 0, y: 28, scale: 0.985 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <div>
              <span className="eyebrow">PREDICT SHORTAGES. PREVENT WASTE. PROTECT LIVES.</span>
              <h2>
                A more prepared network
                <br />
                starts with a clearer view.
              </h2>
            </div>
            <div>
              <Link href="/demo" className="btn btn-dark">
                Explore the simulated workspace <ArrowUpRight size={17} />
              </Link>
              <p>No account needed. Clearly labeled synthetic data.</p>
            </div>
          </motion.section>
        </main>
        <motion.footer className="marketing-footer section-wrap" {...reveal(0, 18)}>
          <div>
            <Brand />
            <p>
              Healthcare supply intelligence,
              <br />
              with evidence behind every decision.
            </p>
          </div>
          <div>
            <a href="#platform">Platform</a>
            <Link href="/demo">Read-only demo</Link>
            <Link href="/lab">Browser rehearsal</Link>
            <Link href="/login">Sign in</Link>
          </div>
          <div className="footer-note">
            Supply-chain decision support only.
            <br />
            No patient data. No clinical advice.
            <br />
            All displayed operational data is simulated.
          </div>
          <div className="footer-bottom">
            © 2026 MedBridge AI<span>Built for a better balance.</span>
          </div>
        </motion.footer>
      </div>
    </MotionConfig>
  );
}
export function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285f4"
        d="M21.6 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.4a4.6 4.6 0 0 1-2 3v2.5h3.3c1.9-1.8 2.9-4.3 2.9-7.4"
      />
      <path
        fill="#34a853"
        d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.5c-.9.6-2 .9-3.4.9a6 6 0 0 1-5.6-4.1H3v2.6A10 10 0 0 0 12 22"
      />
      <path fill="#fbbc05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3a10 10 0 0 0 0 9z" />
      <path
        fill="#ea4335"
        d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8A9.5 9.5 0 0 0 12 2a10 10 0 0 0-9 5.5l3.4 2.6A6 6 0 0 1 12 6"
      />
    </svg>
  );
}
