import { useMemo } from 'react';
import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import ErrorBoundary from './ErrorBoundary.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { fmtPct } from '../utils/format.js';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// Reads theme colours after the theme attribute changes.
function useChartColors() {
  const { theme } = useTheme();
  return useMemo(
    () => ({
      ok: cssVar('--chd-ok'),
      risk: cssVar('--chd-risk'),
      warn: cssVar('--chd-warn'),
      text: cssVar('--bs-body-color'),
      muted: cssVar('--bs-secondary-color'),
      grid: cssVar('--bs-border-color-translucent'),
      surface: cssVar('--bs-body-bg'),
    }),
    // theme is the trigger: the CSS variables change when it does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme],
  );
}

// Accessible table fallback (also used if the chart library fails).
function BucketTable({ metrics }) {
  return (
    <table className="table table-sm mb-0">
      <thead>
        <tr>
          <th>Attendance bracket</th>
          <th className="text-end">Learners</th>
        </tr>
      </thead>
      <tbody>
        {metrics.attendanceBuckets.map((b) => (
          <tr key={b.key}>
            <td>{b.label}</td>
            <td className="text-end">{b.count}</td>
          </tr>
        ))}
        <tr>
          <td>On track / At risk</td>
          <td className="text-end">
            {metrics.onTrackCount} / {metrics.atRiskCount}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

function StandingDonut({ metrics, c }) {
  const data = {
    labels: ['On-Track', 'At-Risk'],
    datasets: [
      {
        data: [metrics.onTrackCount, metrics.atRiskCount],
        backgroundColor: [c.ok, c.risk],
        borderColor: c.surface,
        borderWidth: 3,
        hoverOffset: 6,
      },
    ],
  };
  const options = {
    maintainAspectRatio: false,
    cutout: '68%',
    plugins: {
      legend: { position: 'bottom', labels: { color: c.text, usePointStyle: true, padding: 16 } },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const total = metrics.onTrackCount + metrics.atRiskCount;
            const pct = total ? Math.round((ctx.raw / total) * 1000) / 10 : 0;
            return ` ${ctx.label}: ${ctx.raw} learner(s) (${pct}%)`;
          },
        },
      },
    },
  };
  return (
    <div className="chart-box">
      <Doughnut data={data} options={options} aria-label="Standing ratio donut chart" role="img" />
      <div className="position-absolute top-50 start-50 translate-middle text-center" style={{ marginTop: -18, pointerEvents: 'none' }}>
        <div className="fs-3 fw-bold" style={{ color: c.ok }}>
          {fmtPct(metrics.standingRatio.onTrack)}
        </div>
        <div className="small text-body-secondary">on track</div>
      </div>
    </div>
  );
}

function AttendanceBars({ metrics, c, threshold }) {
  const colors = [c.risk, c.warn, c.ok, c.ok];
  const data = {
    labels: metrics.attendanceBuckets.map((b) => b.label),
    datasets: [{ label: 'Learners', data: metrics.attendanceBuckets.map((b) => b.count), backgroundColor: colors, borderRadius: 6, maxBarThickness: 56 }],
  };
  const options = {
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (ctx) => ` ${ctx.raw} learner(s)` } },
    },
    scales: {
      x: { ticks: { color: c.text }, grid: { display: false } },
      y: { beginAtZero: true, ticks: { color: c.muted, precision: 0 }, grid: { color: c.grid }, title: { display: true, text: 'Learners', color: c.muted } },
    },
  };
  return (
    <>
      <div className="chart-box">
        <Bar data={data} options={options} aria-label="Attendance spread bar chart" role="img" />
      </div>
      <div className="small text-body-secondary mt-2">
        Red and orange brackets are below the {threshold}% attendance benchmark.
      </div>
    </>
  );
}

export default function ChartsPanel({ metrics, thresholds }) {
  const c = useChartColors();
  const empty = metrics.totalStudents === 0;
  return (
    <div className="row g-3">
      <div className="col-lg-5">
        <div className="card panel shadow-sm">
          <div className="card-header">
            <i className="bi bi-pie-chart me-2" />
            Standing ratio
          </div>
          <div className="card-body">
            {empty || !c ? (
              <div className="text-body-secondary small">No learners to chart.</div>
            ) : (
              <ErrorBoundary fallback={<BucketTable metrics={metrics} />}>
                <StandingDonut metrics={metrics} c={c} />
              </ErrorBoundary>
            )}
          </div>
        </div>
      </div>
      <div className="col-lg-7">
        <div className="card panel shadow-sm">
          <div className="card-header">
            <i className="bi bi-bar-chart me-2" />
            Attendance spread
          </div>
          <div className="card-body">
            {empty || !c ? (
              <div className="text-body-secondary small">No learners to chart.</div>
            ) : (
              <ErrorBoundary fallback={<BucketTable metrics={metrics} />}>
                <AttendanceBars metrics={metrics} c={c} threshold={thresholds.attendance} />
              </ErrorBoundary>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
