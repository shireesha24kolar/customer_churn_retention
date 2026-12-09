import { toPng } from 'html-to-image';

export async function downloadDashboardPng(element, filename = 'churn-retention-dashboard.png') {
  if (!element) return;
  const dataUrl = await toPng(element, {
    quality: 0.98,
    pixelRatio: 2,
    backgroundColor: '#0b1120',
  });
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
}

export function downloadSummaryCsv(analytics, filename = 'churn-summary-metrics.csv') {
  const { kpis, cancellationReasons, bySegment, byPlanType, byAgeGroup, byRegion } = analytics;
  const lines = [
    ['Section', 'Metric / Category', 'Total', 'Churned', 'Retained', 'Churn Rate %', 'Lost MRR ($)'],
    ['Overall', 'All Customers', kpis.totalCustomers, kpis.churnedCustomers, kpis.retainedCustomers, kpis.churnRate, kpis.lostMRR],
    ...byPlanType.map((p) => ['Billing Cycle', p.name, p.total, p.churned, p.retained, p.churnRate, p.lostMRR]),
    ...bySegment.map((s) => ['Segment', s.name, s.total, s.churned, s.retained, s.churnRate, s.lostMRR]),
    ...byAgeGroup.map((a) => ['Age Group', a.name, a.total, a.churned, a.retained, a.churnRate, a.lostMRR]),
    ...byRegion.map((r) => ['Region', r.name, r.total, r.churned, r.retained, r.churnRate, r.lostMRR]),
    ...cancellationReasons.map((c) => ['Cancel Reason', c.reason, c.count, c.count, 0, c.pctOfChurn, c.lostMRR]),
  ];

  const csvContent = lines
    .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadDashboardHtml(analytics, aiReport, datasetName = 'Dataset') {
  const { kpis, cancellationReasons, byPlanType, bySegment, byAgeGroup, byRegion, byTenureBand } = analytics;
  const generatedAt = new Date().toLocaleString();

  const renderTableRows = (items, labelKey = 'name') =>
    items
      .map(
        (item) => `
      <tr>
        <td><strong>${escapeHtml(item[labelKey])}</strong></td>
        <td>${item.total ?? item.count}</td>
        <td>${item.churned ?? item.count}</td>
        <td>${item.churnRate ?? item.pctOfChurn}%</td>
        <td>$${(item.lostMRR || 0).toLocaleString()}</td>
      </tr>`
      )
      .join('');

  const recHtml = aiReport.recommendations
    .map(
      (rec) => `
    <div class="rec-card">
      <div class="rec-meta">
        <span class="badge badge-${rec.priority.toLowerCase()}">${rec.priority} Priority</span>
        <span class="category">${escapeHtml(rec.category)}</span>
      </div>
      <h3>${escapeHtml(rec.title)}</h3>
      <p class="evidence"><strong>Data Evidence:</strong> ${escapeHtml(rec.evidence)}</p>
      <ul>${rec.actions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
      <p class="impact"><strong>Expected Impact:</strong> ${escapeHtml(rec.expectedImpact)}</p>
    </div>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Customer Churn & Retention Report - ${escapeHtml(datasetName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 32px; background: #f8fafc; color: #0f172a; line-height: 1.5; }
  .container { max-width: 1100px; margin: 0 auto; }
  .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 24px; }
  h1 { margin: 0; font-size: 26px; color: #0f172a; }
  .subtitle { color: #64748b; font-size: 14px; margin-top: 4px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 28px; }
  .kpi { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; }
  .kpi-label { font-size: 12px; text-transform: uppercase; color: #64748b; font-weight: 600; }
  .kpi-val { font-size: 26px; font-weight: 700; margin-top: 6px; color: #0f172a; }
  .kpi-sub { font-size: 12px; color: #64748b; margin-top: 4px; }
  .section { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin-bottom: 20px; }
  h2 { margin: 0 0 14px; font-size: 18px; color: #1e293b; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
  th { background: #f1f5f9; font-weight: 600; color: #475569; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  .rec-card { border: 1px solid #cbd5e1; border-left: 4px solid #6366f1; border-radius: 8px; padding: 16px; margin-bottom: 14px; background: #fafbff; }
  .rec-meta { display: flex; gap: 10px; align-items: center; margin-bottom: 6px; }
  .badge { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; text-transform: uppercase; }
  .badge-high { background: #fee2e2; color: #b91c1c; }
  .badge-medium { background: #fef3c7; color: #b45309; }
  .category { font-size: 12px; color: #6366f1; font-weight: 600; }
  .rec-card h3 { margin: 4px 0 8px; font-size: 16px; }
  .evidence, .impact { font-size: 13px; color: #334155; margin: 6px 0; }
  ul { margin: 8px 0; padding-left: 20px; font-size: 13px; }
  @media print { body { background: #fff; padding: 12px; } .section { break-inside: avoid; } }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <div>
      <h1>Customer Churn & Retention Analysis Report</h1>
      <div class="subtitle">Dataset: ${escapeHtml(datasetName)} &bull; Generated: ${escapeHtml(generatedAt)}</div>
    </div>
    <div><strong>Health Score: ${aiReport.healthScore}/100 (${aiReport.riskLevel} Risk)</strong></div>
  </div>

  <div class="kpi-grid">
    <div class="kpi"><div class="kpi-label">Churn Rate</div><div class="kpi-val">${kpis.churnRate}%</div><div class="kpi-sub">${kpis.churnedCustomers} of ${kpis.totalCustomers} customers</div></div>
    <div class="kpi"><div class="kpi-label">Retention Rate</div><div class="kpi-val">${kpis.retentionRate}%</div><div class="kpi-sub">${kpis.retainedCustomers} active customers</div></div>
    <div class="kpi"><div class="kpi-label">Lost MRR</div><div class="kpi-val">$${kpis.lostMRR.toLocaleString()}</div><div class="kpi-sub">Active MRR: $${kpis.activeMRR.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Avg Tenure (Churned)</div><div class="kpi-val">${kpis.avgTenureChurned} mo</div><div class="kpi-sub">Retained avg: ${kpis.avgTenureRetained} mo</div></div>
  </div>

  <div class="section">
    <h2>AI Executive Summary</h2>
    <p>${escapeHtml(aiReport.executiveSummary)}</p>
  </div>

  <div class="grid-2">
    <div class="section">
      <h2>Monthly vs Yearly Subscription Patterns</h2>
      <table><thead><tr><th>Plan Type</th><th>Total</th><th>Churned</th><th>Churn %</th><th>Lost MRR</th></tr></thead>
      <tbody>${renderTableRows(byPlanType)}</tbody></table>
    </div>
    <div class="section">
      <h2>Churn by Tenure Band</h2>
      <table><thead><tr><th>Tenure</th><th>Total</th><th>Churned</th><th>Churn %</th><th>Lost MRR</th></tr></thead>
      <tbody>${renderTableRows(byTenureBand)}</tbody></table>
    </div>
  </div>

  <div class="section">
    <h2>Reasons for Customer Cancellations</h2>
    <table><thead><tr><th>Reason</th><th>Churned Count</th><th>Churned</th><th>% of Churn</th><th>Lost MRR</th></tr></thead>
    <tbody>${renderTableRows(cancellationReasons, 'reason')}</tbody></table>
  </div>

  <div class="grid-2">
    <div class="section">
      <h2>Customer Segments</h2>
      <table><thead><tr><th>Segment</th><th>Total</th><th>Churned</th><th>Churn %</th><th>Lost MRR</th></tr></thead>
      <tbody>${renderTableRows(bySegment)}</tbody></table>
    </div>
    <div class="section">
      <h2>Demographics: Age Group & Region</h2>
      <table><thead><tr><th>Age Group</th><th>Total</th><th>Churned</th><th>Churn %</th><th>Lost MRR</th></tr></thead>
      <tbody>${renderTableRows(byAgeGroup)}</tbody></table>
      <br/>
      <table><thead><tr><th>Region</th><th>Total</th><th>Churned</th><th>Churn %</th><th>Lost MRR</th></tr></thead>
      <tbody>${renderTableRows(byRegion)}</tbody></table>
    </div>
  </div>

  <div class="section">
    <h2>AI Retention & Customer Growth Recommendations</h2>
    ${recHtml}
  </div>
</div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'churn-dashboard-report.html';
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
