import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { SCORE_LIMITS, scoreStats } from '../utils/index.js';
import { useChartColors, withAlpha } from '../hooks/useChartColors.js';
import { valueLabelsPlugin } from './chartPlugins.js';
import ErrorBoundary from './ErrorBoundary.jsx';
import { fmtNum } from '../utils/format.js';

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip);

const pct = (v, max) => (typeof v === 'number' ? Math.round((v / max) * 1000) / 10 : null);

// One student's evaluation and viva marks next to the batch average.
// Both marks are drawn as a percentage of their maximum (eval /100, viva /20)
// so they share one axis; the labels show the actual marks.
export default function StudentPerformanceChart({ student, students }) {
  const c = useChartColors();
  const active = students.filter((s) => s.status === 'ACTIVE');
  const avgEval = scoreStats(active.map((s) => s.evaluationScore)).average;
  const avgViva = scoreStats(active.map((s) => s.vivaScore)).average;
  const { evaluationScore: ev, vivaScore: viva } = student;

  if (ev === null && viva === null) {
    return <div className="small text-body-secondary">No evaluation or viva marks recorded yet. Use Edit Details to add them.</div>;
  }

  const data = {
    labels: ['Evaluation', 'Viva'],
    datasets: [
      {
        label: student.name,
        data: [pct(ev, SCORE_LIMITS.evaluation), pct(viva, SCORE_LIMITS.viva)],
        backgroundColor: [c.evaluation, c.viva],
        borderRadius: 6,
        maxBarThickness: 64,
        valueLabels: [ev !== null ? `${ev}/100` : 'N/A', viva !== null ? `${viva}/20` : 'N/A'],
      },
      {
        label: 'Batch average',
        data: [pct(avgEval, SCORE_LIMITS.evaluation), pct(avgViva, SCORE_LIMITS.viva)],
        backgroundColor: [withAlpha(c.evaluation, 0.25), withAlpha(c.viva, 0.25)],
        borderColor: [c.evaluation, c.viva],
        borderWidth: 1.5,
        borderDash: [4, 3],
        borderRadius: 6,
        maxBarThickness: 64,
        valueLabels: [avgEval !== null ? `avg ${avgEval}` : '', avgViva !== null ? `avg ${avgViva}` : ''],
      },
    ],
  };

  const options = {
    maintainAspectRatio: false,
    animation: { duration: 600, easing: 'easeOutQuart' },
    layout: { padding: { top: 22 } },
    plugins: {
      legend: { display: false },
      valueLabels: { color: c.text },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const isEval = ctx.dataIndex === 0;
            const max = isEval ? SCORE_LIMITS.evaluation : SCORE_LIMITS.viva;
            const raw = ctx.datasetIndex === 0 ? (isEval ? ev : viva) : isEval ? avgEval : avgViva;
            return ` ${ctx.dataset.label}: ${fmtNum(raw)}/${max} (${fmtNum(ctx.raw)}%)`;
          },
        },
      },
    },
    scales: {
      x: { ticks: { color: c.text, font: { weight: '600' } }, grid: { display: false } },
      y: {
        min: 0,
        max: 100,
        ticks: { color: c.muted, stepSize: 20, callback: (v) => `${v}%` },
        grid: { color: c.grid },
        title: { display: true, text: '% of maximum marks', color: c.muted },
      },
    },
  };

  return (
    <div>
      <div className="d-flex flex-wrap gap-3 small mb-2">
        <span className="d-inline-flex align-items-center">
          <span className="legend-swatch me-1" style={{ background: c.evaluation }} />
          Evaluation (/100)
        </span>
        <span className="d-inline-flex align-items-center">
          <span className="legend-swatch me-1" style={{ background: c.viva }} />
          Viva (/20)
        </span>
        <span className="d-inline-flex align-items-center text-body-secondary">
          <span className="legend-swatch legend-swatch-outline me-1" />
          Batch C101 average
        </span>
      </div>
      <ErrorBoundary
        fallback={
          <div className="small">
            Evaluation {fmtNum(ev)}/100 (batch avg {fmtNum(avgEval)}) · Viva {fmtNum(viva)}/20 (batch avg {fmtNum(avgViva)})
          </div>
        }
      >
        <div className="chart-box" style={{ height: 230 }} role="img" aria-label={`${student.name}: evaluation ${fmtNum(ev)} out of 100, viva ${fmtNum(viva)} out of 20`}>
          <Bar data={data} options={options} plugins={[valueLabelsPlugin]} />
        </div>
      </ErrorBoundary>
    </div>
  );
}
