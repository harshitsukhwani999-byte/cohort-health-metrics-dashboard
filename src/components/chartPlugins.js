// Small Chart.js plugins used by the performance graphs. Values come from
// chart options / dataset fields, so they update whenever the data changes.

// Dashed horizontal line for the batch average.
// Options: plugins.averageLine = { value, color, label }
export const averageLinePlugin = {
  id: 'averageLine',
  afterDatasetsDraw(chart, _args, opts) {
    const value = opts?.value;
    const scale = chart.scales.y;
    if (value === null || value === undefined || !scale) return;
    const y = scale.getPixelForValue(value);
    const { left, right } = chart.chartArea;
    const { ctx } = chart;
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = opts.color || '#888';
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (opts.label) {
      ctx.font = '600 11px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      const width = ctx.measureText(opts.label).width;
      ctx.fillStyle = opts.background || 'rgba(255,255,255,0.85)';
      ctx.fillRect(right - width - 10, y - 18, width + 8, 16);
      ctx.fillStyle = opts.color || '#888';
      ctx.fillText(opts.label, right - 6, y - 3);
    }
    ctx.restore();
  },
};

// Writes each bar's value above it. Text comes from dataset.valueLabels.
// Options: plugins.valueLabels = { color }
export const valueLabelsPlugin = {
  id: 'valueLabels',
  afterDatasetsDraw(chart, _args, opts) {
    const { ctx } = chart;
    ctx.save();
    ctx.font = '600 12px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillStyle = opts?.color || '#333';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    chart.data.datasets.forEach((dataset, di) => {
      const meta = chart.getDatasetMeta(di);
      if (meta.hidden || !dataset.valueLabels) return;
      meta.data.forEach((bar, i) => {
        const text = dataset.valueLabels[i];
        if (text) ctx.fillText(text, bar.x, bar.y - 4);
      });
    });
    ctx.restore();
  },
};
