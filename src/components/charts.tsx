'use client';
import { useLocale } from '@/components/locale-provider';
import {
  Area,
  ComposedChart,
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Forecast, forecastPair } from '@/lib/compute/stockout';
import { Network } from '@/lib/domain';
import { useReducedMotion } from 'motion/react';
import { useId } from 'react';
const tooltipStyle = {
  background: 'var(--panel)',
  border: '1.5px solid var(--border)',
  borderRadius: 12,
  boxShadow: '4px 4px 0 var(--shadow-color)',
  color: 'var(--text)',
  fontSize: 12,
  padding: '12px 16px',
};
export function ForecastChart({ risk, network }: { risk: Forecast; network: Network }) {
  const { t, display, date, number } = useLocale();

  const reduced = useReducedMotion();
  const fillId = useId();
  const lower = forecastPair(network, risk.facilityId, risk.medicineId, risk.horizon, {
    ...risk.demand,
    daily: risk.demand.uncertainty.high,
  }).simulation.days;
  const upper = forecastPair(network, risk.facilityId, risk.medicineId, risk.horizon, {
    ...risk.demand,
    daily: risk.demand.uncertainty.low,
  }).simulation.days;
  const rows = risk.simulation.days.map((d, i) => ({
    date: d.date,
    stock: d.remaining,
    demand: d.demand,
    unmet: d.unmet,
    low: lower[i]?.remaining || 0,
    high: upper[i]?.remaining || 0,
    band: [lower[i]?.remaining || 0, upper[i]?.remaining || 0],
  }));
  return (
    <>
      <div
        className="chart-container"
        role="img"
        aria-label={t('charts.dailyProjectedUsableStockUnmetDemandAndDemandScenario')}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ left: -15, right: 16, top: 15, bottom: 0 }}>
            <defs>
              <pattern
                id={fillId}
                width="7"
                height="7"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(35)"
              >
                <rect width="7" height="7" fill="var(--highlight-blue)" fillOpacity="0.45" />
                <line
                  x1="0"
                  x2="0"
                  y1="0"
                  y2="7"
                  stroke="var(--chart-ink)"
                  strokeWidth="1.2"
                  opacity="0.45"
                />
              </pattern>
            </defs>
            <CartesianGrid stroke="var(--grid)" vertical={false} strokeDasharray="5 6" />
            <XAxis
              dataKey="date"
              tickFormatter={(v) => number(new Date(v).getUTCDate())}
              tickLine={false}
              axisLine={false}
              minTickGap={35}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
            />
            <YAxis
              tickFormatter={(value) => number(Number(value))}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: 'var(--text)' }}
              cursor={{ stroke: 'var(--chart-ink)', strokeDasharray: '3 4' }}
              labelFormatter={(v) => date(String(v))}
              formatter={(value) =>
                Array.isArray(value)
                  ? value.map((entry) => number(Number(entry))).join('–')
                  : number(Number(value))
              }
            />
            <Area
              name={t('charts.scenarioStockRange')}
              dataKey="band"
              stroke="none"
              fill={`url(#${fillId})`}
              fillOpacity={0.7}
              isAnimationActive={!reduced}
            />
            <Area
              name={t('charts.projectedStock')}
              dataKey="stock"
              stroke="var(--chart-ink)"
              strokeWidth={2.5}
              fill="var(--success-bg)"
              fillOpacity={0.5}
              isAnimationActive={!reduced}
              animationDuration={220}
              activeDot={{
                r: 5,
                fill: 'var(--highlight-blue)',
                stroke: 'var(--chart-ink)',
                strokeWidth: 2,
              }}
            />
            <Line
              name={t('charts.unmetDailyDemand')}
              dataKey="unmet"
              stroke="var(--risk-line)"
              strokeWidth={2}
              strokeDasharray="4 3"
              dot={false}
              isAnimationActive={!reduced}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="forecast-legend">
        <span>
          <i className="dot teal" />
          {t('workspace.usableStock')}
        </span>
        <span>
          <i className="dot rose" />
          {t('charts.unmetDailyDemand')}
        </span>
        <span>
          <i className="scenario-key" />
          {t('charts.demandScenarioRange')}
        </span>
      </div>
      <p className="caption">
        {display(risk.demand.uncertainty.kind)}
        {t('charts.bandUsesLowHighDailyDemandScenariosItIs')} {date(network.asOf)}.
      </p>
      <details className="chart-data">
        <summary>{t('charts.viewAccessibleForecastData')}</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t('charts.date')}</th>
                <th>{t('charts.demand')}</th>
                <th>{t('charts.stock')}</th>
                <th>{t('charts.unmet')}</th>
                <th>{t('charts.scenarioStockLow')}</th>
                <th>{t('charts.scenarioStockHigh')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.date}>
                  <td>{date(r.date)}</td>
                  <td>{r.demand}</td>
                  <td>{r.stock}</td>
                  <td>{r.unmet}</td>
                  <td>{r.low}</td>
                  <td>{r.high}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
export function DemandHistory({ risk, network }: { risk: Forecast; network: Network }) {
  const { t, display, number, date } = useLocale();

  const reduced = useReducedMotion();
  const data = network.consumption
    .filter((c) => c.facilityId === risk.facilityId && c.medicineId === risk.medicineId)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-28);
  return (
    <>
      <div className="history-chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ left: -25, right: 10 }}>
            <XAxis dataKey="date" hide />
            <YAxis
              tickFormatter={(value) => number(Number(value))}
              axisLine={false}
              tickLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: 'var(--text)' }}
              labelFormatter={(v) => date(String(v))}
              formatter={(value) => number(Number(value))}
            />
            <Line
              dataKey="units"
              name={t('charts.observedDaily')}
              stroke="var(--chart-ink)"
              strokeWidth={2.5}
              dot={{
                r: 2.5,
                fill: 'var(--highlight-blue)',
                stroke: 'var(--chart-ink)',
                strokeWidth: 1,
              }}
              activeDot={{ r: 5, fill: 'var(--highlight-blue)', strokeWidth: 2 }}
              connectNulls={false}
              isAnimationActive={!reduced}
              animationDuration={220}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="caption">
        {t('charts.28DayObservedHistory')} {number(risk.demand.missingDays)}{' '}
        {t('charts.missingDaysGapsAreNotZeroConsumption')}
      </p>
      <details className="chart-data">
        <summary>{t('charts.viewObservedConsumptionData')}</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t('charts.date')}</th>
                <th>{t('charts.observedUnits')}</th>
                <th>{t('charts.qualityFlag')}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id}>
                  <td>{date(c.date)}</td>
                  <td>{c.units === null ? t('charts.missing') : number(c.units, 2)}</td>
                  <td>{display(c.qualityFlag)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

export function ImpactComparison({
  baseline,
  redistributed,
  combined,
}: {
  baseline: number;
  redistributed: number;
  combined: number;
}) {
  const { t, number } = useLocale();

  const reduced = useReducedMotion();
  const patternId = useId();
  const data = [
    { name: t('workspace.noAction'), units: baseline, fill: `url(#${patternId})` },
    { name: t('shared.redistribution'), units: redistributed, fill: 'var(--highlight-blue)' },
    { name: t('shared.withProcurement'), units: combined, fill: 'var(--success-bg)' },
  ];
  return (
    <div className="impact-chart-wrap">
      <div className="impact-chart-label">
        <span>{t('workspace.projectedUnmetDemand')}</span>
        <span>{t('charts.unitsLowerIsBetter')}</span>
      </div>
      <div
        className="impact-chart"
        role="img"
        aria-label={t('charts.projectedUnmetDemandByInterventionExactValuesAppearIn')}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 18, right: 18, left: 0, bottom: 0 }} barSize={64}>
            <defs>
              <pattern
                id={patternId}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(35)"
              >
                <rect width="6" height="6" fill="var(--danger-bg)" />
                <line
                  x1="0"
                  x2="0"
                  y1="0"
                  y2="6"
                  stroke="var(--ink)"
                  strokeWidth="1"
                  opacity="0.5"
                />
              </pattern>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="5 6" />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              interval={0}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              tickFormatter={(v: number) => number(v)}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: 'var(--text)' }}
              cursor={{ fill: 'var(--panel2)' }}
              formatter={(value) => [number(Number(value)), t('charts.unmetUnits')]}
            />
            <Bar
              dataKey="units"
              name={t('workspace.projectedUnmetUnits2')}
              radius={[10, 10, 0, 0]}
              stroke="var(--chart-ink)"
              strokeWidth={1.5}
              isAnimationActive={!reduced}
              animationDuration={350}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
