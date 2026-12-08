'use client';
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
import { date, number } from '@/lib/format';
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
        aria-label="Daily projected usable stock, unmet demand and demand scenario range. Exact values are available below."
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
                <rect width="7" height="7" fill="var(--lavender)" fillOpacity="0.45" />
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
              tickFormatter={(v) => new Date(v).getUTCDate().toString()}
              tickLine={false}
              axisLine={false}
              minTickGap={35}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: 'var(--text)' }}
              cursor={{ stroke: 'var(--chart-ink)', strokeDasharray: '3 4' }}
              labelFormatter={(v) => date(String(v))}
            />
            <Area
              name="Demand scenario stock range"
              dataKey="band"
              stroke="none"
              fill={`url(#${fillId})`}
              fillOpacity={0.7}
              isAnimationActive={!reduced}
            />
            <Area
              name="Projected usable stock"
              dataKey="stock"
              stroke="var(--chart-ink)"
              strokeWidth={2.5}
              fill="var(--green)"
              fillOpacity={0.5}
              isAnimationActive={!reduced}
              animationDuration={220}
              activeDot={{
                r: 5,
                fill: 'var(--lavender)',
                stroke: 'var(--chart-ink)',
                strokeWidth: 2,
              }}
            />
            <Line
              name="Unmet daily demand"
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
          Usable stock
        </span>
        <span>
          <i className="dot rose" />
          Unmet daily demand
        </span>
        <span>
          <i className="scenario-key" />
          Demand scenario range
        </span>
      </div>
      <p className="caption">
        {risk.demand.uncertainty.kind}. Band uses low/high daily-demand scenarios; it is not a
        calibrated multi-day confidence interval. As of {date(network.asOf)}.
      </p>
      <details className="chart-data">
        <summary>View accessible forecast data</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Demand</th>
                <th>Stock</th>
                <th>Unmet</th>
                <th>Scenario stock low</th>
                <th>Scenario stock high</th>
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
              axisLine={false}
              tickLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: 'var(--text)' }}
              labelFormatter={(v) => date(String(v))}
            />
            <Line
              dataKey="units"
              name="Observed daily units"
              stroke="var(--chart-ink)"
              strokeWidth={2.5}
              dot={{ r: 2.5, fill: 'var(--lavender)', stroke: 'var(--chart-ink)', strokeWidth: 1 }}
              activeDot={{ r: 5, fill: 'var(--lavender)', strokeWidth: 2 }}
              connectNulls={false}
              isAnimationActive={!reduced}
              animationDuration={220}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="caption">
        28-day observed history · {number(risk.demand.missingDays)} missing days · gaps are not zero
        consumption.
      </p>
      <details className="chart-data">
        <summary>View observed consumption data</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Observed units</th>
                <th>Quality flag</th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id}>
                  <td>{date(c.date)}</td>
                  <td>{c.units === null ? 'Missing' : number(c.units, 2)}</td>
                  <td>{c.qualityFlag}</td>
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
  const reduced = useReducedMotion();
  const patternId = useId();
  const data = [
    { name: 'No action', units: baseline, fill: `url(#${patternId})` },
    { name: 'Redistribution', units: redistributed, fill: 'var(--lavender)' },
    { name: 'With procurement', units: combined, fill: 'var(--green)' },
  ];
  return (
    <div className="impact-chart-wrap">
      <div className="impact-chart-label">
        <span>Projected unmet demand</span>
        <span>Units · lower is better</span>
      </div>
      <div
        className="impact-chart"
        role="img"
        aria-label="Projected unmet demand by intervention. Exact values appear in the comparison table."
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
                <rect width="6" height="6" fill="var(--pink)" />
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
              formatter={(value) => [number(Number(value)), 'Unmet units']}
            />
            <Bar
              dataKey="units"
              name="Projected unmet units"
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
