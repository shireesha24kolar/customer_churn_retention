import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Upload,
  Download,
  Sparkles,
  Users,
  TrendingDown,
  DollarSign,
  Clock,
  Filter,
  SlidersHorizontal,
  FileSpreadsheet,
  Image as ImageIcon,
  FileCode2,
  Printer,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  PieChart as PieIcon,
  Calendar,
  Bot,
} from 'lucide-react';
import {
  STANDARD_FIELDS,
  autoDetectMapping,
  normalizeRows,
  parseCsvFile,
  parseCsvText,
} from './utils/csvParser';
import { computeChurnAnalytics } from './utils/churnAnalytics';
import { generateAiRecommendations, generateGeminiDeepDive } from './utils/aiRecommendations';
import {
  downloadDashboardHtml,
  downloadDashboardPng,
  downloadSummaryCsv,
} from './utils/exportDashboard';

const TooltipStyle = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#f1f5f9',
  fontSize: '12px',
};

const fmtCurrency = (v) =>
  `$${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtPct = (v) => `${Number(v || 0).toFixed(1)}%`;

export default function App() {
  const [datasetName, setDatasetName] = useState('sample_churn_data.csv');
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [showMapper, setShowMapper] = useState(false);

  const [activeTab, setActiveTab] = useState('overview');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Filters
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [channelFilter, setChannelFilter] = useState('All');
  const [planTypeFilter, setPlanTypeFilter] = useState('All');
  const [regionFilter, setRegionFilter] = useState('All');

  // Optional Gemini Deep-Dive
  const [geminiKey, setGeminiKey] = useState('');
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiOutput, setGeminiOutput] = useState('');
  const [geminiError, setGeminiError] = useState('');

  const fileInputRef = useRef(null);
  const dashboardRef = useRef(null);

  useEffect(() => {
    fetch('/sample_churn_data.csv')
      .then((res) => res.text())
      .then((text) => {
        const parsed = parseCsvText(text);
        setHeaders(parsed.headers);
        setRawRows(parsed.rawRows);
        setMapping(autoDetectMapping(parsed.headers));
      })
      .catch((err) => setUploadError(`Could not load sample data: ${err.message}`));
  }, []);

  const { rows: normalizedRows, duplicateCount } = useMemo(() => {
    if (!rawRows.length) return { rows: [], duplicateCount: 0 };
    return normalizeRows(rawRows, mapping);
  }, [rawRows, mapping]);

  const filterOptions = useMemo(() => {
    const uniq = (fn) => {
      const vals = Array.from(new Set(normalizedRows.map(fn).filter(Boolean))).sort();
      return vals.length > 0 ? ['All', ...vals] : [];
    };
    return {
      segments: uniq((r) => r.customer_segment),
      channels: uniq((r) => r.acquisition_channel),
      planTypes: uniq((r) => r.plan_type),
      regions: uniq((r) => r.region),
    };
  }, [normalizedRows]);

  const filteredRows = useMemo(() => {
    return normalizedRows.filter((r) => {
      if (segmentFilter !== 'All' && r.customer_segment !== segmentFilter) return false;
      if (channelFilter !== 'All' && r.acquisition_channel !== channelFilter) return false;
      if (planTypeFilter !== 'All' && r.plan_type !== planTypeFilter) return false;
      if (regionFilter !== 'All' && r.region !== regionFilter) return false;
      return true;
    });
  }, [normalizedRows, segmentFilter, channelFilter, planTypeFilter, regionFilter]);

  const analytics = useMemo(() => computeChurnAnalytics(filteredRows), [filteredRows]);
  const aiReport = useMemo(() => generateAiRecommendations(analytics), [analytics]);

  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploadError('');
    setGeminiOutput('');
    try {
      const parsed = await parseCsvFile(file);
      setDatasetName(file.name);
      setHeaders(parsed.headers);
      setRawRows(parsed.rawRows);
      const detected = autoDetectMapping(parsed.headers);
      setMapping(detected);
      setSegmentFilter('All');
      setChannelFilter('All');
      setPlanTypeFilter('All');
      setRegionFilter('All');
      if (!detected.churned && !detected.cancel_date) {
        setShowMapper(true);
      }
    } catch (err) {
      setUploadError(err.message || 'Failed to parse CSV file.');
    }
  };

  const handleRunGemini = async () => {
    if (!geminiKey.trim()) {
      setGeminiError('Please enter a Gemini API key first.');
      return;
    }
    setGeminiError('');
    setGeminiLoading(true);
    try {
      const text = await generateGeminiDeepDive(geminiKey, analytics);
      setGeminiOutput(text);
    } catch (err) {
      setGeminiError(err.message);
    } finally {
      setGeminiLoading(false);
    }
  };

  const statusPieData = [
    { name: 'Retained', value: analytics.kpis.retainedCustomers, color: '#10b981' },
    { name: 'Churned', value: analytics.kpis.churnedCustomers, color: '#ef4444' },
  ];

  const primaryDemographicTable =
    analytics.available.hasSegment
      ? { title: 'Customer Segment', rows: analytics.bySegment }
      : analytics.available.hasChannel
      ? { title: 'Acquisition Channel', rows: analytics.byChannel }
      : analytics.available.hasRegion
      ? { title: 'Region', rows: analytics.byRegion }
      : null;

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar">
        <div className="brand">
          <h1>
            <BarChart3 size={26} color="#818cf8" />
            Customer Churn & Retention Intelligence
          </h1>
          <p>
            Active dataset: <strong>{datasetName}</strong> ({filteredRows.length.toLocaleString()} of{' '}
            {normalizedRows.length.toLocaleString()} unique customers
            {duplicateCount > 0 ? ` • ${duplicateCount} duplicate IDs removed` : ''})
          </p>
        </div>

        <div className="actions-bar no-print">
          <button className="btn" onClick={() => setShowMapper(true)} title="Adjust CSV column mapping">
            <SlidersHorizontal size={15} /> Map Columns
          </button>
          <a className="btn" href="/sample_churn_data.csv" download="sample_churn_data.csv">
            <FileSpreadsheet size={15} /> Sample CSV
          </a>
          <button
            className="btn btn-primary"
            onClick={() => downloadDashboardHtml(analytics, aiReport, datasetName)}
          >
            <FileCode2 size={15} /> Download HTML Report
          </button>
          <button className="btn" onClick={() => downloadDashboardPng(dashboardRef.current)}>
            <ImageIcon size={15} /> PNG
          </button>
          <button className="btn" onClick={() => downloadSummaryCsv(analytics)}>
            <Download size={15} /> Summary CSV
          </button>
          <button className="btn" onClick={() => window.print()}>
            <Printer size={15} /> Print / PDF
          </button>
        </div>
      </header>

      {/* CSV Upload Dropzone */}
      <div
        className={`upload-banner no-print ${isDragging ? 'dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFileUpload(file);
        }}
      >
        <div className="upload-info">
          <div className="upload-icon">
            <Upload size={20} />
          </div>
          <div>
            <strong>Upload any Customer Churn CSV</strong>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              Core requirement: only <strong>Churn Status</strong> (or <strong>Churn Date</strong>) is required — all
              other columns (reasons, plans, revenue, demographics, dates) are optional and auto-adapted.
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            style={{ display: 'none' }}
            onChange={(e) => handleFileUpload(e.target.files?.[0])}
          />
          <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
            <Upload size={15} /> Choose CSV File
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="card" style={{ borderColor: 'var(--danger)', color: '#fca5a5' }}>
          <AlertTriangle size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
          {uploadError}
        </div>
      )}

      {/* Interactive Filters (only show filters for columns present in CSV) */}
      {(filterOptions.segments.length > 0 ||
        filterOptions.channels.length > 0 ||
        filterOptions.planTypes.length > 0 ||
        filterOptions.regions.length > 0) && (
        <div className="filter-bar no-print">
          <div className="filter-group">
            <Filter size={15} color="#818cf8" />
            <strong>Filters:</strong>
          </div>
          {filterOptions.segments.length > 0 && (
            <div className="filter-group">
              <span>Segment</span>
              <select value={segmentFilter} onChange={(e) => setSegmentFilter(e.target.value)}>
                {filterOptions.segments.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}
          {filterOptions.channels.length > 0 && (
            <div className="filter-group">
              <span>Channel</span>
              <select value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)}>
                {filterOptions.channels.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}
          {filterOptions.planTypes.length > 0 && (
            <div className="filter-group">
              <span>Billing Cycle</span>
              <select value={planTypeFilter} onChange={(e) => setPlanTypeFilter(e.target.value)}>
                {filterOptions.planTypes.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          )}
          {filterOptions.regions.length > 0 && (
            <div className="filter-group">
              <span>Region</span>
              <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)}>
                {filterOptions.regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}
          {(segmentFilter !== 'All' ||
            channelFilter !== 'All' ||
            planTypeFilter !== 'All' ||
            regionFilter !== 'All') && (
            <button
              className="btn"
              style={{ padding: '5px 10px', fontSize: '12px' }}
              onClick={() => {
                setSegmentFilter('All');
                setChannelFilter('All');
                setPlanTypeFilter('All');
                setRegionFilter('All');
              }}
            >
              Reset
            </button>
          )}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="tabs no-print">
        <button className={`tab ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>
          <PieIcon size={15} /> Overview & Churn Reasons
        </button>
        <button
          className={`tab ${activeTab === 'segments' ? 'active' : ''}`}
          onClick={() => setActiveTab('segments')}
        >
          <Users size={15} /> Demographics & Segments
        </button>
        <button
          className={`tab ${activeTab === 'patterns' ? 'active' : ''}`}
          onClick={() => setActiveTab('patterns')}
        >
          <Calendar size={15} /> Monthly vs Yearly Patterns
        </button>
        <button className={`tab ${activeTab === 'ai' ? 'active' : ''}`} onClick={() => setActiveTab('ai')}>
          <Sparkles size={15} /> AI Recommendations ({aiReport.recommendations.length})
        </button>
      </div>

      {/* Dashboard Capture Area */}
      <div ref={dashboardRef}>
        {/* KPI Cards */}
        <section className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-header">
              <span>Customer Churn Rate</span>
              <TrendingDown size={18} color="#ef4444" />
            </div>
            <div className="kpi-value" style={{ color: '#f87171' }}>
              {fmtPct(analytics.kpis.churnRate)}
            </div>
            <div className="kpi-sub">
              {analytics.kpis.churnedCustomers.toLocaleString()} churned of{' '}
              {analytics.kpis.totalCustomers.toLocaleString()} total
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-header">
              <span>Retention Rate</span>
              <CheckCircle2 size={18} color="#10b981" />
            </div>
            <div className="kpi-value" style={{ color: '#34d399' }}>
              {fmtPct(analytics.kpis.retentionRate)}
            </div>
            <div className="kpi-sub">
              {analytics.kpis.retainedCustomers.toLocaleString()} active retained accounts
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-header">
              <span>{analytics.available.hasRevenue ? 'Lost Monthly Revenue (MRR)' : 'Churned Customers'}</span>
              <DollarSign size={18} color="#f59e0b" />
            </div>
            <div className="kpi-value" style={{ color: '#fbbf24' }}>
              {analytics.available.hasRevenue
                ? fmtCurrency(analytics.kpis.lostMRR)
                : analytics.kpis.churnedCustomers.toLocaleString()}
            </div>
            <div className="kpi-sub">
              {analytics.available.hasRevenue
                ? `Active MRR: ${fmtCurrency(analytics.kpis.activeMRR)}`
                : 'No revenue column mapped (optional)'}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-header">
              <span>{analytics.available.hasTenure ? 'Avg Tenure (Churned vs Retained)' : 'Total Customers'}</span>
              <Clock size={18} color="#818cf8" />
            </div>
            <div className="kpi-value">
              {analytics.available.hasTenure ? (
                <>
                  {analytics.kpis.avgTenureChurned ?? 0}{' '}
                  <span style={{ fontSize: '15px', color: 'var(--text-muted)' }}>mo</span>
                </>
              ) : (
                analytics.kpis.totalCustomers.toLocaleString()
              )}
            </div>
            <div className="kpi-sub">
              {analytics.available.hasTenure
                ? `Retained avg: ${analytics.kpis.avgTenureRetained ?? 0} months`
                : 'No tenure column mapped (optional)'}
            </div>
          </div>
        </section>

        {/* TAB 1: OVERVIEW & CHURN REASONS */}
        {activeTab === 'overview' && (
          <>
            <div className="grid-2">
              {analytics.available.hasReasons ? (
                <div className="card">
                  <h3 className="card-title">Reasons for Customer Cancellations</h3>
                  <p className="card-sub">Share of churned customers by primary cancellation driver</p>
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <BarChart
                        data={analytics.cancellationReasons}
                        layout="vertical"
                        margin={{ top: 5, right: 24, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                        <YAxis type="category" dataKey="reason" width={165} stroke="#cbd5e1" fontSize={12} />
                        <Tooltip
                          contentStyle={TooltipStyle}
                          formatter={(val, name, props) => [
                            `${val} customers (${fmtPct(props.payload.pctOfChurn)})`,
                            'Churned',
                          ]}
                        />
                        <Bar dataKey="count" fill="#ef4444" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : (
                <div className="card">
                  <h3 className="card-title">Reasons for Customer Cancellations</h3>
                  <p className="card-sub">Optional column not detected in this CSV</p>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    Include a <code>churn_reason</code> or <code>cancellation_reason</code> column to visualize why
                    customers leave, or map an existing column via <strong>Map Columns</strong>.
                  </p>
                </div>
              )}

              <div className="card">
                <h3 className="card-title">Retained vs Churned Split</h3>
                <p className="card-sub">Overall customer base retention health</p>
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={statusPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={70}
                        outerRadius={105}
                        paddingAngle={4}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
                      >
                        {statusPieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={TooltipStyle} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="grid-2">
              {analytics.available.hasTrend && (
                <div className="card">
                  <h3 className="card-title">Monthly Signups vs Cancellations</h3>
                  <p className="card-sub">Cohort acquisition and cancellation volume over time</p>
                  <div style={{ width: '100%', height: 280 }}>
                    <ResponsiveContainer>
                      <LineChart data={analytics.monthlyTrend} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} />
                        <Tooltip contentStyle={TooltipStyle} />
                        <Legend />
                        <Line type="monotone" dataKey="signups" name="New Signups" stroke="#10b981" strokeWidth={2.5} />
                        <Line
                          type="monotone"
                          dataKey="cancellations"
                          name="Cancellations"
                          stroke="#ef4444"
                          strokeWidth={2.5}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {analytics.available.hasTenure && (
                <div className="card">
                  <h3 className="card-title">Churn Rate by Tenure Band</h3>
                  <p className="card-sub">Where customers drop off during their lifecycle</p>
                  <div style={{ width: '100%', height: 280 }}>
                    <ResponsiveContainer>
                      <BarChart data={analytics.byTenureBand} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                        <Tooltip contentStyle={TooltipStyle} formatter={(v) => [fmtPct(v), 'Churn Rate']} />
                        <Bar dataKey="churnRate" name="Churn Rate %" fill="#6366f1" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* TAB 2: DEMOGRAPHICS & SEGMENTS */}
        {activeTab === 'segments' && (
          <>
            <div className="grid-2">
              {analytics.available.hasSegment && (
                <div className="card">
                  <h3 className="card-title">Churn Rate by Customer Segment</h3>
                  <p className="card-sub">Retention comparison across customer segments</p>
                  <div style={{ width: '100%', height: 280 }}>
                    <ResponsiveContainer>
                      <BarChart data={analytics.bySegment}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                        <Tooltip contentStyle={TooltipStyle} formatter={(v) => [fmtPct(v), 'Churn Rate']} />
                        <Bar dataKey="churnRate" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {analytics.available.hasChannel && (
                <div className="card">
                  <h3 className="card-title">Churn Rate by Acquisition Channel</h3>
                  <p className="card-sub">Which acquisition sources bring higher-retention customers</p>
                  <div style={{ width: '100%', height: 280 }}>
                    <ResponsiveContainer>
                      <BarChart data={analytics.byChannel}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                        <Tooltip contentStyle={TooltipStyle} formatter={(v) => [fmtPct(v), 'Churn Rate']} />
                        <Bar dataKey="churnRate" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {analytics.available.hasAgeGroup && (
                <div className="card">
                  <h3 className="card-title">Churn Rate by Age Group</h3>
                  <p className="card-sub">Demographic retention distribution across age bands</p>
                  <div style={{ width: '100%', height: 280 }}>
                    <ResponsiveContainer>
                      <BarChart data={analytics.byAgeGroup}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                        <Tooltip contentStyle={TooltipStyle} formatter={(v) => [fmtPct(v), 'Churn Rate']} />
                        <Bar dataKey="churnRate" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {analytics.available.hasGender && (
                <div className="card">
                  <h3 className="card-title">Churn Rate by Gender</h3>
                  <p className="card-sub">Demographic churn distribution by gender</p>
                  <div style={{ width: '100%', height: 280 }}>
                    <ResponsiveContainer>
                      <BarChart data={analytics.byGender}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                        <Tooltip contentStyle={TooltipStyle} formatter={(v) => [fmtPct(v), 'Churn Rate']} />
                        <Bar dataKey="churnRate" fill="#ec4899" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>

            <div className="grid-2">
              {analytics.available.hasRegion && (
                <div className="card">
                  <h3 className="card-title">Churn Rate by Region</h3>
                  <p className="card-sub">Geographic churn hotspots and lost MRR</p>
                  <div style={{ width: '100%', height: 260 }}>
                    <ResponsiveContainer>
                      <BarChart data={analytics.byRegion}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                        <Tooltip contentStyle={TooltipStyle} formatter={(v) => [fmtPct(v), 'Churn Rate']} />
                        <Bar dataKey="churnRate" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {primaryDemographicTable && (
                <div className="card">
                  <h3 className="card-title">{primaryDemographicTable.title} Summary Table</h3>
                  <p className="card-sub">Detailed counts, churn rate, and lost MRR</p>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{primaryDemographicTable.title}</th>
                        <th>Customers</th>
                        <th>Churned</th>
                        <th>Churn %</th>
                        {analytics.available.hasRevenue && <th>Lost MRR</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {primaryDemographicTable.rows.map((s) => (
                        <tr key={s.name}>
                          <td>
                            <strong>{s.name}</strong>
                          </td>
                          <td>{s.total}</td>
                          <td>{s.churned}</td>
                          <td style={{ color: s.churnRate > analytics.kpis.churnRate ? '#f87171' : '#34d399' }}>
                            {fmtPct(s.churnRate)}
                          </td>
                          {analytics.available.hasRevenue && <td>{fmtCurrency(s.lostMRR)}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {/* TAB 3: MONTHLY VS YEARLY PATTERNS */}
        {activeTab === 'patterns' && (
          <>
            <div className="grid-2">
              {analytics.available.hasPlanType ? (
                <div className="card">
                  <h3 className="card-title">Billing Cycle Churn (Monthly / Quarterly / Yearly)</h3>
                  <p className="card-sub">Comparing churn % across subscription contract lengths</p>
                  <div style={{ width: '100%', height: 290 }}>
                    <ResponsiveContainer>
                      <BarChart data={analytics.byPlanType}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                        <Tooltip contentStyle={TooltipStyle} />
                        <Legend />
                        <Bar dataKey="churnRate" name="Churn Rate %" fill="#ef4444" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="retentionRate" name="Retention Rate %" fill="#10b981" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : (
                <div className="card">
                  <h3 className="card-title">Billing Cycle Patterns</h3>
                  <p className="card-sub">Optional column not detected in this CSV</p>
                </div>
              )}

              {analytics.available.hasPlanTier && (
                <div className="card">
                  <h3 className="card-title">Churn Rate by Plan Tier</h3>
                  <p className="card-sub">Retention performance across subscription tiers</p>
                  <div style={{ width: '100%', height: 290 }}>
                    <ResponsiveContainer>
                      <BarChart data={analytics.byPlanTier}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                        <Tooltip contentStyle={TooltipStyle} formatter={(v) => [fmtPct(v), 'Churn Rate']} />
                        <Bar dataKey="churnRate" name="Churn Rate %" fill="#ec4899" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>

            {analytics.available.hasPlanType && (
              <div className="card">
                <h3 className="card-title">Subscription Billing Breakdown</h3>
                <p className="card-sub">Detailed comparison of contract types</p>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Billing Cycle</th>
                      <th>Total Subscribers</th>
                      <th>Churned</th>
                      <th>Retained</th>
                      <th>Churn Rate</th>
                      {analytics.available.hasTenure && <th>Avg Tenure</th>}
                      {analytics.available.hasRevenue && <th>Lost MRR</th>}
                      {analytics.available.hasRevenue && <th>Active MRR</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.byPlanType.map((p) => (
                      <tr key={p.name}>
                        <td>
                          <strong>{p.name}</strong>
                        </td>
                        <td>{p.total}</td>
                        <td>{p.churned}</td>
                        <td>{p.retained}</td>
                        <td>{fmtPct(p.churnRate)}</td>
                        {analytics.available.hasTenure && <td>{p.avgTenure} mo</td>}
                        {analytics.available.hasRevenue && <td>{fmtCurrency(p.lostMRR)}</td>}
                        {analytics.available.hasRevenue && <td>{fmtCurrency(p.activeMRR)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* TAB 4: AI RECOMMENDATIONS */}
        {activeTab === 'ai' && (
          <>
            <div className="ai-hero">
              <div style={{ flex: 1, minWidth: 280 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Sparkles size={20} color="#818cf8" />
                  <strong style={{ fontSize: 17 }}>AI Retention & Growth Diagnosis</strong>
                </div>
                <p style={{ margin: 0, fontSize: 14, color: '#cbd5e1', lineHeight: 1.6 }}>
                  {aiReport.executiveSummary}
                </p>
              </div>
              <div className="health-badge">
                <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Retention Health
                </div>
                <div className="health-score">{aiReport.healthScore}/100</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#fbbf24' }}>{aiReport.riskLevel} Risk</div>
              </div>
            </div>

            <div className="rec-grid" style={{ marginBottom: 24 }}>
              {aiReport.recommendations.map((rec) => (
                <div key={rec.id} className={`rec-card ${rec.priority.toLowerCase()}`}>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                    <span className={`pill pill-${rec.priority.toLowerCase()}`}>{rec.priority} Priority</span>
                    <span className="pill pill-cat">{rec.category}</span>
                  </div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>{rec.title}</h3>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 10px' }}>
                    <strong style={{ color: '#e2e8f0' }}>Data Evidence:</strong> {rec.evidence}
                  </p>
                  <ul style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 13, lineHeight: 1.55 }}>
                    {rec.actions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                  <div
                    style={{
                      fontSize: 12,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--success-soft)',
                      color: '#6ee7b7',
                    }}
                  >
                    <strong>Expected Impact:</strong> {rec.expectedImpact}
                  </div>
                </div>
              ))}
            </div>

            {/* Optional Live Gemini Strategy Generator */}
            <div className="card no-print">
              <h3 className="card-title">
                <Bot size={18} color="#818cf8" /> Optional: Live Gemini AI Strategy Deep-Dive
              </h3>
              <p className="card-sub">
                Already powered by our built-in data engine above. Optionally paste a Gemini API key (stays in your
                browser session) to generate a custom 30-60-90 day executive memo from your uploaded CSV.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                <input
                  type="password"
                  className="input-field"
                  style={{ flex: 1, minWidth: 240 }}
                  placeholder="Optional: AIza... Gemini API Key"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                />
                <button className="btn btn-primary" onClick={handleRunGemini} disabled={geminiLoading}>
                  <Sparkles size={15} /> {geminiLoading ? 'Generating...' : 'Generate Deep-Dive Strategy'}
                </button>
              </div>
              {geminiError && <div style={{ color: '#fca5a5', fontSize: 13 }}>{geminiError}</div>}
              {geminiOutput && (
                <pre
                  style={{
                    whiteSpace: 'pre-wrap',
                    background: '#0b1120',
                    padding: 16,
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    fontSize: 13,
                    lineHeight: 1.6,
                    fontFamily: 'inherit',
                  }}
                >
                  {geminiOutput}
                </pre>
              )}
            </div>

            {/* High-Risk Active Customers */}
            {analytics.highRiskCustomers.length > 0 && (
              <div className="card">
                <h3 className="card-title">Top At-Risk Active Customers (Immediate Retention Targets)</h3>
                <p className="card-sub">
                  Retained customers showing high-risk signals (Monthly plan, early tenure, high support tickets, low score)
                </p>
                <div style={{ overflowX: 'auto' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Customer ID</th>
                        <th>Segment / Channel</th>
                        <th>Plan</th>
                        {analytics.available.hasRevenue && <th>MRR</th>}
                        <th>Risk Score</th>
                        <th>Risk Signals</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.highRiskCustomers.slice(0, 10).map((c) => (
                        <tr key={c.customer_id}>
                          <td>
                            <strong>{c.customer_id}</strong>
                          </td>
                          <td>{c.customer_segment || c.acquisition_channel || '—'}</td>
                          <td>
                            {[c.plan_type, c.plan_tier].filter(Boolean).join(' • ') || '—'}
                          </td>
                          {analytics.available.hasRevenue && <td>{fmtCurrency(c.monthly_revenue)}</td>}
                          <td style={{ color: '#f87171', fontWeight: 700 }}>{c.riskScore}/100</td>
                          <td>{c.riskFactors.join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Column Mapper Modal */}
      {showMapper && (
        <div className="modal-backdrop" onClick={() => setShowMapper(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: '0 0 6px' }}>CSV Column Mapping</h2>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-muted)' }}>
              Only <strong>Churn Status</strong> (or <strong>Churn Date</strong>) is required. All other columns are
              optional and enhance the dashboard when present.
            </p>
            <div className="mapping-grid">
              {STANDARD_FIELDS.map((field) => (
                <div key={field.key} className="mapping-row">
                  <label>
                    {field.label}{' '}
                    <span style={{ fontSize: 11, color: field.required ? '#fca5a5' : 'var(--text-muted)' }}>
                      ({field.required ? 'Core' : 'Optional'})
                    </span>
                  </label>
                  <select
                    value={mapping[field.key] || ''}
                    onChange={(e) => setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  >
                    <option value="">-- Not Mapped --</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
              <button className="btn btn-primary" onClick={() => setShowMapper(false)}>
                Apply & Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
