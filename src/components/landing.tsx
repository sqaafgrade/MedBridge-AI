'use client';
import { LanguageSwitcher } from './language-switcher';
import { useLocale } from '@/components/locale-provider';
import { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import Image from 'next/image';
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
  const { t, number, money, date } = useLocale();

  const [step, setStep] = useState(0),
    [menu, setMenu] = useState(false);
  const { network, analytics, redistribution } = data;
  const risk = analytics.baseline.risks.find((r) => r.id === 'fac-a:med-x')!;
  const steps = [
    {
      title: t('landing.anticipateTheGap'),
      text: t('landing.facilityAHoldsV0UnitsOfMedicineXHistorical', {
        v0: risk.onHand,
        v1: date(risk.stockoutDate),
      }),
      tag: t('landing.forecastedWithEvidence'),
      icon: Activity,
    },
    {
      title: t('landing.findASaferBalance'),
      text: t('landing.theBatchAwareEngineFindsV0FeasibleMedicineX', {
        v0: redistribution.selected.filter(
          (c) => c.medicineId === 'med-x' && c.receiver === 'fac-a',
        ).length,
      }),
      tag: t('landing.feasibilityVerified'),
      icon: ScanLine,
    },
    {
      title: t('landing.coordinateWithConfidence'),
      text: t('landing.reviewTheRecommendationObtainSeparateDonorAndReceiverApprovals'),
      tag: t('landing.humanAuthorizationAlways'),
      icon: PackageCheck,
    },
  ];
  const StepIcon = steps[step].icon;
  return (
    <MotionConfig reducedMotion="user">
      <div className="landing">
        <a href="#main" className="skip-link">
          {t('landing.skipToContent')}
        </a>
        <header className="marketing-nav">
          <div className="marketing-nav-inner">
            <Brand />
            <nav
              aria-label={t('landing.mainNavigation')}
              className={menu ? 'marketing-links open' : 'marketing-links'}
            >
              <a href="#platform" onClick={() => setMenu(false)}>
                {t('landing.platform')}
              </a>
              <a href="#workflow" onClick={() => setMenu(false)}>
                {t('landing.howItWorks')}
              </a>
              <a href="#impact" onClick={() => setMenu(false)}>
                {t('landing.impact')}
              </a>
              <Link href="/login" onClick={() => setMenu(false)}>
                {t('landing.signIn')}
              </Link>
              <LanguageSwitcher />
            </nav>
            <Link className="btn btn-dark nav-cta" href="/demo">
              {t('landing.exploreThePlatform')} <ArrowUpRight size={16} />
            </Link>
            <button
              className="icon-button mobile-toggle"
              aria-label={menu ? t('landing.closeMenu') : t('landing.openMenu')}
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
          <div className="hero-backdrop">
            <picture className="hero-picture">
              <source
                media="(max-width: 767px)"
                srcSet="/images/pharmacy-hero-yellow-v2-mobile.webp"
              />
              <Image
                className="hero-photograph"
                src="/images/pharmacy-hero-yellow-v2.webp"
                alt=""
                fill
                sizes="100vw"
                loading="eager"
                fetchPriority="high"
              />
            </picture>
            <div className="hero-overlay" aria-hidden="true" />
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
                  {t('landing.healthcareSupplyIntelligence')}
                </motion.div>
                <motion.h1
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.12, ease: EASE }}
                >
                  {t('landing.essentialMedicines')}
                  <br />
                  {t('landing.availableWhen')}
                  <br />
                  <span>{t('landing.theyMatter')}</span>
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.52, delay: 0.2, ease: EASE }}
                >
                  {t('landing.seeShortagesBeforeTheyHappenConnectSurplusToNeed')}
                </motion.p>
                <motion.div
                  className="hero-actions"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.28, ease: EASE }}
                >
                  <Link className="btn btn-dark" href="/login">
                    <GoogleMark />
                    {t('landing.continueWithGoogle')}
                  </Link>
                  <Link className="text-link" href="/demo">
                    {t('landing.exploreDemo')} <ChevronRight size={17} />
                  </Link>
                </motion.div>
                <motion.div
                  className="hero-footnote"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.36, ease: EASE }}
                >
                  <ShieldCheck size={16} /> {t('landing.explainableIntelligenceHumanLedDecisions')}
                </motion.div>
              </motion.div>
            </section>
            <div className="hero-photo-note">
              <span aria-hidden="true" />
              {t('landing.visibilityStartsAvailability')}
            </div>
          </div>
          <div className="principle-strip">
            <motion.div className="section-wrap" {...reveal(0, 14)}>
              <motion.span {...reveal(0.05, 10)}>
                <Activity />
                {t('landing.predictShortages')}
              </motion.span>
              <i />
              <motion.span {...reveal(0.13, 10)}>
                <Boxes />
                {t('landing.preventWaste')}
              </motion.span>
              <i />
              <motion.span {...reveal(0.21, 10)}>
                <Hospital />
                {t('landing.protectAvailability')}
              </motion.span>
              <motion.small {...reveal(0.28, 10)}>
                {t('landing.oneConnectedIntelligenceLayer')}
              </motion.small>
            </motion.div>
          </div>
          <section className="problem-section section-wrap" id="platform">
            <motion.div
              className="hero-visual problem-visual"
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
                <span>{t('landing.networkIntelligence')}</span>
                <span className="simulation-pill">{t('landing.simulation')}</span>
              </div>
              <div className="hero-network-header">
                <div>
                  <span className="overline">{t('landing.westernRegion')}</span>
                  <h3>{t('landing.aConnectedViewABetterDecision')}</h3>
                </div>
                <span className="date-pill">{t('landing.30DayHorizon')}</span>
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
                  <strong>{t('landing.medicineXFacilityA')}</strong>
                  <small>
                    {t('landing.projectedShortageIn')} {risk.daysRemaining} {t('landing.days')}
                  </small>
                </div>
                <span className="badge critical">{t('landing.review')}</span>
              </motion.div>
              <div className="visual-stats">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.3, ease: EASE }}
                >
                  <strong>{network.facilities.length}</strong>
                  <span>{t('landing.connectedFacilities')}</span>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.38, ease: EASE }}
                >
                  <strong>{number(analytics.impact.unmetUnitsAvoided)}</strong>
                  <span>{t('landing.unmetUnitsAvoidable')}</span>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.46, ease: EASE }}
                >
                  <strong>{money(analytics.impact.expiryValuePotentiallySaved)}</strong>
                  <span>{t('landing.potentialExpirySavings')}</span>
                </motion.div>
              </div>
              <p className="visual-caption">
                {t('landing.modeledPotentialFromSyntheticRecordsNoRealTransfersOr')}
              </p>
            </motion.div>
            <div className="problem-story">
              <motion.div className="section-heading" {...reveal(0)}>
                <span className="eyebrow">{t('landing.theProblemIsnTAlwaysSupply')}</span>
                <h2>
                  {t('landing.itSWhatYourNetwork')}
                  <br />
                  {t('landing.canTSee')}
                </h2>
              </motion.div>
              <motion.div className="problem-copy" {...reveal(0.12)}>
                <p>{t('landing.aCriticalMedicineCanBeRunningOutAtOne')}</p>
                <p>{t('landing.medbridgeAiBringsDemandInventoryExpiryAndLogisticsInto')}</p>
                <motion.div className="inline-note" {...reveal(0.22, 14)}>
                  <CheckCircle2 size={20} />{' '}
                  {t('landing.builtForCoordinatorsGroundedInFacilityLevelEvidence')}
                </motion.div>
              </motion.div>
            </div>
          </section>
          <section className="capabilities section-wrap">
            <motion.div className="section-heading horizontal" {...reveal(0)}>
              <div>
                <span className="eyebrow">{t('landing.fiveEnginesOneConnectedWorkflow')}</span>
                <h2>
                  {t('landing.fromFragmentedStock')}
                  <br />
                  {t('landing.toSharedIntelligence')}
                </h2>
              </div>
              <p>
                {t('landing.deterministicCalculationsAtTheCore')}
                <br />
                {t('landing.aiThatExplainsTheEvidence')}
              </p>
            </motion.div>
            <div className="engine-grid">
              {[
                {
                  icon: Activity,
                  title: t('landing.seeTheShortageAhead'),
                  text: t(
                    'landing.dailyConsumptionForecastingUsableStockAndConfirmedReceiptsReveal',
                  ),
                  link: 'risks',
                  label: t('landing.stockoutIntelligence'),
                },
                {
                  icon: Clock3,
                  title: t('landing.giveEveryBatchAFuture'),
                  text: t('landing.fefoSimulationIdentifiesUnitsUnlikelyToBeConsumedBefore'),
                  link: 'expiry',
                  label: t('landing.expiryIntelligence'),
                },
                {
                  icon: Truck,
                  title: t('landing.moveSurplusTowardNeed'),
                  text: t('landing.rankFeasibleAllocationsAfterCheckingDonorReservesShelfLife'),
                  link: 'redistribution',
                  label: t('landing.smartRedistribution'),
                },
                {
                  icon: Boxes,
                  title: t('landing.buyWhatSStillNeeded'),
                  text: t('landing.planResidualDemandAroundSupplierLeadTimesPackSizes'),
                  link: 'procurement',
                  label: t('landing.procurementPlanning'),
                },
                {
                  icon: BrainCircuit,
                  title: t('landing.understandEveryDecision'),
                  text: t(
                    'landing.traceRecommendationsToVerifiedInputsExplicitAssumptionsAndOperational',
                  ),
                  link: 'intelligence',
                  label: t('landing.aiDecisionIntelligence'),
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
                    {t('landing.exploreCapability')} <ChevronRight size={16} />
                  </span>
                </MotionLink>
              ))}
            </div>
            <section className="clinical-gallery section-wrap">
              <motion.div className="section-heading horizontal" {...reveal(0)}>
                <div>
                  <span className="eyebrow">{t('landing.realClinicalEnvironments')}</span>
                  <h2>{t('landing.builtForTeamsOnTheFloor')}</h2>
                </div>
                <p>{t('landing.visualGalleryDesc')}</p>
              </motion.div>
              <div className="clinical-gallery-grid">
                {[
                  {
                    src: '/images/landing-coldchain.jpg',
                    alt: t('landing.galleryColdAlt'),
                    tag: t('landing.galleryTagStorage'),
                    title: t('landing.galleryColdTitle'),
                    text: t('landing.galleryColdText'),
                  },
                  {
                    src: '/images/landing-logistics.jpg',
                    alt: t('landing.galleryLogisticsAlt'),
                    tag: t('landing.galleryTagTransit'),
                    title: t('landing.galleryLogisticsTitle'),
                    text: t('landing.galleryLogisticsText'),
                  },
                  {
                    src: '/images/landing-clinical-team.jpg',
                    alt: t('landing.galleryTeamAlt'),
                    tag: t('landing.galleryTagGovernance'),
                    title: t('landing.galleryTeamTitle'),
                    text: t('landing.galleryTeamText'),
                  },
                ].map((card, idx) => (
                  <motion.article
                    key={card.src}
                    className="gallery-card"
                    initial={{ opacity: 0, y: 24, scale: 0.985 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={VIEWPORT}
                    transition={{ duration: 0.55, delay: idx * 0.09, ease: EASE }}
                  >
                    <div className="gallery-media">
                      <Image
                        src={card.src}
                        alt={card.alt}
                        width={1280}
                        height={720}
                        sizes="(max-width: 800px) 100vw, 33vw"
                      />
                    </div>
                    <div className="gallery-body">
                      <span className="gallery-tag">
                        <span aria-hidden="true" />
                        {card.tag}
                      </span>
                      <h3>{card.title}</h3>
                      <p>{card.text}</p>
                    </div>
                  </motion.article>
                ))}
              </div>
            </section>
          </section>
          <section className="workflow-section" id="workflow">
            <div className="section-wrap workflow-layout">
              <motion.div {...reveal(0)}>
                <span className="eyebrow">{t('landing.intelligenceThatLeadsToAction')}</span>
                <h2>
                  {t('landing.aShortageSpotted')}
                  <br />
                  {t('landing.aConnectionMade')}
                  <br />
                  <span>{t('landing.aBetterBalance')}</span>
                </h2>
                <p>{t('landing.followAReproducibleMedicineXScenarioAcrossFictionalFacilities')}</p>
                <div
                  className="workflow-tabs"
                  role="tablist"
                  aria-label={t('landing.supplyIntelligenceWorkflow')}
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
                  {t('landing.runTheInteractiveRehearsal')} <ChevronRight size={16} />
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
                    <Sparkles size={16} /> {t('landing.syntheticScenario')}
                  </span>
                  <span>0{step + 1} / 03</span>
                </div>
                <div className="walkthrough-nodes">
                  <div className={step === 0 ? 'facility-box problem' : 'facility-box'}>
                    <Hospital />
                    <strong>{t('landing.facilityA')}</strong>
                    <span>
                      {risk.onHand} {t('landing.unitsShortageRisk')}
                    </span>
                  </div>
                  <div className={'moving-package step-' + step}>
                    <div className="package-path" />
                    <PackageCheck />
                  </div>
                  <div className="facility-box">
                    <Hospital />
                    <strong>{t('landing.facilityB')}</strong>
                    <span>
                      {number(
                        network.batches
                          .filter((b) => b.facilityId === 'fac-b' && b.medicineId === 'med-x')
                          .reduce((s, b) => s + b.onHand, 0),
                      )}{' '}
                      {t('landing.unitsUsableSurplus')}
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
              <span className="eyebrow">{t('landing.measuredPossibilitiesHonestlyPresented')}</span>
              <h2>
                {t('landing.makeThePotential')}
                <br />
                {t('landing.impactVisible')}
              </h2>
              <p>{t('landing.compareNoActionWithFeasibleRedistributionUsingTheSame')}</p>
              <Link href="/demo/reports" className="text-link">
                {t('landing.inspectTheEvidence')} <ChevronRight size={17} />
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
                <span>{t('landing.projectedShortageDaysAvoidable')}</span>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.975 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={VIEWPORT}
                transition={{ duration: 0.55, delay: 0.16, ease: EASE }}
              >
                <strong>{number(analytics.impact.expiryUnitsPotentiallySaved)}</strong>
                <span>{t('landing.unitsPotentiallySavedFromExpiry')}</span>
              </motion.div>
              <motion.p {...reveal(0.24, 12)}>
                {t('landing.calculatedFromTheSeededNetworkAsOf')} {date(network.asOf)}
                {t('landing.potentialOutcomesAreEstimatesNeverClaimsOfRealHealthcare')}
              </motion.p>
            </div>
          </section>
          <section className="trust-section section-wrap">
            <motion.div className="trust-title" {...reveal(0)}>
              <LockKeyhole />
              <h2>{t('landing.trustIsPartOfTheArchitecture')}</h2>
              <p>{t('landing.designedForTheRealitiesOfHealthcareOperations')}</p>
            </motion.div>
            <div className="trust-grid">
              <motion.div {...reveal(0.06)}>
                <ShieldCheck />
                <h3>{t('landing.authorizedByPeople')}</h3>
                <p>{t('landing.googleOnlySignInExplicitlyProvisionedRolesAndSeparate')}</p>
              </motion.div>
              <motion.div {...reveal(0.15)}>
                <ScanLine />
                <h3>{t('landing.verifiableByDesign')}</h3>
                <p>{t('landing.batchLevelEvidenceHistoricalBacktestingAndAnAppendOnly')}</p>
              </motion.div>
              <motion.div {...reveal(0.24)}>
                <BrainCircuit />
                <h3>{t('landing.resilientIntelligence')}</h3>
                <p>{t('landing.serverSideGeminiExplanationsWithADeterministicFallbackCore')}</p>
              </motion.div>
            </div>
            <motion.div className="tech-line" {...reveal(0.28, 12)}>
              {t('landing.nextJs')} <span>·</span> {t('landing.postgresql')} <span>·</span>{' '}
              {t('landing.firebase')} <span>·</span> {t('landing.gemini')} <span>·</span>{' '}
              {t('landing.drizzle')}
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
              <span className="eyebrow">
                {t('landing.predictShortagesPreventWasteProtectLives')}
              </span>
              <h2>
                {t('landing.aMorePreparedNetwork')}
                <br />
                {t('landing.startsWithAClearerView')}
              </h2>
            </div>
            <div>
              <Link href="/demo" className="btn btn-dark">
                {t('landing.exploreTheSimulatedWorkspace')} <ArrowUpRight size={17} />
              </Link>
              <p>{t('landing.noAccountNeededClearlyLabeledSyntheticData')}</p>
            </div>
          </motion.section>
        </main>
        <motion.footer className="marketing-footer section-wrap" {...reveal(0, 18)}>
          <div>
            <Brand />
            <p>
              {t('landing.healthcareSupplyIntelligence2')}
              <br />
              {t('landing.withEvidenceBehindEveryDecision')}
            </p>
          </div>
          <div>
            <a href="#platform">{t('landing.platform')}</a>
            <Link href="/demo">{t('landing.readOnlyDemo')}</Link>
            <Link href="/lab">{t('landing.browserRehearsal')}</Link>
            <Link href="/login">{t('landing.signIn')}</Link>
          </div>
          <div className="footer-note">
            {t('landing.supplyChainDecisionSupportOnly')}
            <br />
            {t('landing.noPatientDataNoClinicalAdvice')}
            <br />
            {t('landing.allDisplayedOperationalDataIsSimulated')}
          </div>
          <div className="footer-bottom">
            {t('landing.2026MedbridgeAi')}
            <span>{t('landing.builtForABetterBalance')}</span>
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
