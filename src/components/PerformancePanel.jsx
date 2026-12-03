import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import { batchPerformance, SCORE_LIMITS } from '../utils/index.js';
import { useChartColors, withAlpha } from '../hooks/useChartColors.js';
import { averageLinePlugin } from './chartPlugins.js';
import ErrorBoundary from './ErrorBoundary.jsx';
import { EmptyState } from './StateViews.jsx';
import { fmtNum } from '../utils/format.js';

ChartJS.register(LineElement, PointElement, BarElement, CategoryScale, LinearScale, Filler, Tooltip, Legend);

const METRICS = {
  evaluation: { key: 'evaluationScore', title: 'Evaluation performance', short: 'Evaluation', outOf: SCORE_LIMITS.evaluation, colorKey: 'evaluation' },
  viva: { key: 'vivaScore', title: 'Viva performance', short: 'Viva', outOf: SCORE_LIMITS.viva, colorKey: 'viva' },
};

const shortId = (id) => id.replace(/^[A-Za-z]+-?/, '') || id;

function StatChip({ label, value, color }) {
  return (
    <div className="stat-chip">
      <span className="stat-chip-label">
        {color && <span className="legend-dot me-1" style={{ background: color }} />}
        {label}
      </span>
      <span className="stat-chip-value">{value}</span>
    </div>
  );
}

// Table version of the data, shown if the chart library fails to load.
function ScoreTable({ series }) {
  return (
    <div className="table-responsive" style={{ maxHeight: 300 }}>
      <table className="table table-sm mb-0">
        <thead>
          <tr>
            <th>Student</th>
            <th className="text-end">Evaluation /100</th>
            <th className="text-end">Viva /20</th>
          </tr>
        </thead>
        <tbody>
          {series.map((s) => (
            <tr key={s.id}>
              <td>
                {s.id} · {s.name}
              </td>
              <td className="text-end">{fmtNum(s.evaluationScore)}</td>
              <td className="text-end">{fmtNum(s.vivaScore)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---- Combined view: evaluation and viva together on one graph ------------
function CombinedChart({ series, c, onOpenDetail }) {
  const data = {
    labels: series.map((s) => shortId(s.id)),
    datasets: [
      {
        label: 'Evaluation (/100)',
        data: series.map((s) => s.evaluationScore),
        yAxisID: 'yEval',
        borderColor: c.evaluation,
        backgroundColor: (ctx) => {
          const { chart } = ctx;
          if (!chart.chartArea) return withAlpha(c.evaluation, 0.12);
          const g = chart.ctx.createLinearGradient(0, chart.chartArea.top, 0, chart.chartArea.bottom);
          g.addColorStop(0, withAlpha(c.evaluation, 0.28));
          g.addColorStop(1, withAlpha(c.evaluation, 0));
          return g;
        },
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: 2.5,
        pointHoverRadius: 6,
        pointBackgroundColor: c.evaluation,
        spanGaps: true,
      },
      {
        label: 'Viva (/20)',
        data: series.map((s) => s.vivaScore),
        yAxisID: 'yViva',
        borderColor: c.viva,
        backgroundColor: c.viva,
        fill: false,
        tension: 0.35,
        borderWidth: 2.5,
        pointStyle: 'rectRot',
        pointRadius: 3,
        pointHoverRadius: 7,
        spanGaps: true,
      },
    ],
  };

  const options = {
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    animation: { duration: 700, easing: 'easeOutQuart' },
    onHover: (evt, elements) => {
      evt.native.target.style.cursor = 'pointer';
      return elements;
    },
    onClick: (_evt, elements, chart) => {
      // Open the detailed view, focused on the series nearest to the click.
      if (!elements.length) return onOpenDetail('both');
      const pos = chart.getElementsAtEventForMode(_evt, 'nearest', { intersect: false }, false)[0];
      onOpenDetail(pos?.datasetIndex === 1 ? 'viva' : 'evaluation');
    },
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: { color: c.text, usePointStyle: true, padding: 16 },
        // Clicking a metric in the legend opens its detailed graph.
        onClick: (_e, item) => onOpenDetail(item.datasetIndex === 1 ? 'viva' : 'evaluation'),
        onHover: (e) => {
          e.native.target.style.cursor = 'pointer';
        },
      },
      tooltip: {
        callbacks: {
          title: (items) => {
            const s = series[items[0].dataIndex];
            return `${s.id} · ${s.name}`;
          },
          label: (ctx) =>
            ctx.datasetIndex === 0
              ? ` Evaluation: ${fmtNum(ctx.raw)}/100`
              : ` Viva: ${fmtNum(ctx.raw)}/20`,
        },
      },
    },
    scales: {
      x: {
        ticks: { color: c.muted, autoSkip: true, maxRotation: 0, maxTicksLimit: 16 },
        grid: { display: false },
        title: { display: true, text: 'Students (by student ID)', color: c.muted },
      },
      yEval: {
        position: 'left',
        min: 0,
        max: 100,
        ticks: { stepSize: 20, color: c.evaluation },
        grid: { color: c.grid },
        title: { display: true, text: 'Evaluation (/100)', color: c.evaluation },
      },
      yViva: {
        position: 'right',
        min: 0,
        max: 20,
        ticks: { stepSize: 4, color: c.viva },
        grid: { drawOnChartArea: false },
        title: { display: true, text: 'Viva (/20)', color: c.viva },
      },
    },
  };

  return (
    <div className="chart-box chart-box-lg" role="img" aria-label="Line graph of evaluation and viva scores for every student in batch C101">
      <Line data={data} options={options} />
    </div>
  );
}

// ---- Detailed view: one graph per metric -----------------------------------
function MetricDetailChart({ metricKey, series, stats, c, focused, onSelectStudent }) {
  const m = METRICS[metricKey];
  const color = c[m.colorKey];
  const ref = useRef(null);

  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [focused]);

  const points = series.filter((s) => typeof s[m.key] === 'number');
  const shade = (v) => {
    const pct = (v / m.outOf) * 100;
    if (pct >= 80) return color;
    if (pct >= 60) return withAlpha(color, 0.65);
    return withAlpha(color, 0.35);
  };

  const data = {
    labels: points.map((s) => shortId(s.id)),
    datasets: [
      {
        label: `${m.short} score`,
        data: points.map((s) => s[m.key]),
        backgroundColor: points.map((s) => shade(s[m.key])),
        hoverBackgroundColor: color,
        borderRadius: 4,
        maxBarThickness: 18,
      },
    ],
  };

  const options = {
    maintainAspectRatio: false,
    animation: { duration: 650, easing: 'easeOutQuart' },
    onHover: (evt, elements) => {
      evt.native.target.style.cursor = elements.length ? 'pointer' : 'default';
    },
    onClick: (_evt, elements) => {
      if (elements.length) onSelectStudent(points[elements[0].index]);
    },
    plugins: {
      legend: { display: false },
      averageLine: {
        value: stats.average,
        color: c.text,
        background: withAlpha(c.surface.startsWith('#') ? c.surface : '#ffffff', 0.85),
        label: stats.average !== null ? `Batch average ${stats.average}/${m.outOf}` : '',
      },
      tooltip: {
        callbacks: {
          title: (items) => {
            const s = points[items[0].dataIndex];
            return `${s.id} · ${s.name}`;
          },
          label: (ctx) => ` ${m.short}: ${ctx.raw}/${m.outOf} (${Math.round((ctx.raw / m.outOf) * 1000) / 10}%)`,
          footer: () => 'Click to open student details',
        },
      },
    },
    scales: {
      x: { ticks: { color: c.muted, autoSkip: true, maxRotation: 0, maxTicksLimit: 14 }, grid: { display: false } },
      y: {
        min: 0,
        max: m.outOf,
        ticks: { color: c.muted, stepSize: m.outOf / 5 },
        grid: { color: c.grid },
        title: { display: true, text: `${m.short} score (/${m.outOf})`, color: c.muted },
      },
    },
  };

  return (
    <div ref={ref} className={`card panel shadow-sm metric-detail ${focused ? 'metric-focused' : ''}`} style={{ '--metric-color': color }}>
      <div className="card-header d-flex align-items-center justify-content-between flex-wrap gap-2">
        <span>
          <span className="legend-dot me-2" style={{ background: color }} />
          {m.title}
          <span className="text-body-secondary fw-normal small ms-1">out of {m.outOf}</span>
        </span>
        <span className="small text-body-secondary fw-normal">{stats.count} students marked</span>
      </div>
      <div className="card-body">
        <div className="d-flex flex-wrap gap-2 mb-3">
          <StatChip label="Average" value={`${fmtNum(stats.average)}/${m.outOf}`} />
          <StatChip label="Median" value={`${fmtNum(stats.median)}/${m.outOf}`} />
          <StatChip label="Range" value={stats.count ? `${stats.min}–${stats.max}` : 'N/A'} />
        </div>
        {points.length === 0 ? (
          <div className="text-body-secondary small">No {m.short.toLowerCase()} marks recorded yet.</div>
        ) : (
          <div className="chart-box chart-box-lg" role="img" aria-label={`Bar graph of ${m.short.toLowerCase()} scores for each student`}>
            <Bar data={data} options={options} plugins={[averageLinePlugin]} />
          </div>
        )}
        <div className="d-flex flex-wrap gap-3 mt-3 small">
          {stats.bands.map((b, i) => (
            <span key={b.key} className="d-inline-flex align-items-center">
              <span className="legend-swatch me-1" style={{ background: i === 0 ? color : withAlpha(color, i === 1 ? 0.65 : 0.35) }} />
              {b.label}: <strong className="ms-1">{b.count}</strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// Overall batch performance. Starts as one combined Eval + Viva graph;
// clicking the graph or a legend item opens the detailed per-metric graphs.
export default function PerformancePanel({ students, onSelectStudent }) {
  const c = useChartColors();
  const [view, setView] = useState('combined'); // 'combined' | 'detail'
  const [focus, setFocus] = useState('both');
  const [order, setOrder] = useState('id'); // 'id' | 'evaluation'

  const perf = useMemo(() => batchPerformance(students), [students]);
  const series = useMemo(() => {
    if (order === 'id') return perf.series;
    return [...perf.series].sort((a, b) => (b.evaluationScore ?? -1) - (a.evaluationScore ?? -1) || (b.vivaScore ?? -1) - (a.vivaScore ?? -1));
  }, [perf.series, order]);

  const openDetail = (metric) => {
    setFocus(metric);
    setView('detail');
  };

  return (
    <div className="card panel shadow-sm performance-panel">
      <div className="card-header d-flex flex-wrap align-items-center gap-2">
        <span className="me-auto">
          <i className="bi bi-graph-up-arrow me-2" />
          Overall batch performance
          <span className="text-body-secondary fw-normal small ms-2">C101 · Evaluation and Viva</span>
        </span>
        <div className="btn-group btn-group-sm" role="group" aria-label="Order students">
          <button type="button" className={`btn ${order === 'id' ? 'btn-secondary' : 'btn-outline-secondary'}`} onClick={() => setOrder('id')}>
            By student ID
          </button>
          <button type="button" className={`btn ${order === 'evaluation' ? 'btn-secondary' : 'btn-outline-secondary'}`} onClick={() => setOrder('evaluation')}>
            By score
          </button>
        </div>
        {view === 'combined' ? (
          <button type="button" className="btn btn-sm btn-primary" onClick={() => openDetail('both')} disabled={!perf.series.length}>
            <i className="bi bi-arrows-angle-expand me-1" />
            Detailed view
          </button>
        ) : (
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setView('combined')}>
            <i className="bi bi-arrow-left me-1" />
            Combined graph
          </button>
        )}
      </div>

      <div className="card-body">
        <div className="d-flex flex-wrap gap-2 mb-3">
          <StatChip label="Avg evaluation" value={`${fmtNum(perf.evaluation.average)}/100`} color={c.evaluation} />
          <StatChip label="Avg viva" value={`${fmtNum(perf.viva.average)}/20`} color={c.viva} />
          <StatChip label="Students with marks" value={perf.series.length} />
          <StatChip label="Evaluation range" value={perf.evaluation.count ? `${perf.evaluation.min}–${perf.evaluation.max}` : 'N/A'} />
          <StatChip label="Viva range" value={perf.viva.count ? `${perf.viva.min}–${perf.viva.max}` : 'N/A'} />
        </div>

        {perf.series.length === 0 ? (
          <EmptyState icon="bi-graph-up" title="No evaluation or viva marks yet">
            Add marks to students to see the batch performance graph.
          </EmptyState>
        ) : view === 'combined' ? (
          <div key="combined" className="view-swap">
            <ErrorBoundary fallback={<ScoreTable series={series} />}>
              <CombinedChart series={series} c={c} onOpenDetail={openDetail} />
            </ErrorBoundary>
            <div className="small text-body-secondary mt-2">
              <i className="bi bi-hand-index me-1" />
              Click the graph, or Evaluation / Viva in the legend, to open the detailed graphs.
            </div>
          </div>
        ) : (
          <div key="detail" className="view-swap">
            <div className="row g-3">
              {['evaluation', 'viva'].map((k) => (
                <div key={k} className="col-xl-6">
                  <ErrorBoundary fallback={<ScoreTable series={series} />}>
                    <MetricDetailChart
                      metricKey={k}
                      series={series}
                      stats={perf[k]}
                      c={c}
                      focused={focus === k}
                      onSelectStudent={onSelectStudent}
                    />
                  </ErrorBoundary>
                </div>
              ))}
            </div>
            <div className="small text-body-secondary mt-2">
              Darker bars are 80% and above, lighter bars 60–79%, palest bars below 60%. Click a bar to open that student.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
