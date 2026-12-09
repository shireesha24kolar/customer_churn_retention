# Customer Churn & Retention Analysis Platform

An interactive **Customer Churn & Retention Intelligence Dashboard** with **CSV upload**, **AI-powered retention & customer-growth recommendations**, **multi-format dashboard downloads**, and companion **MySQL**, **Excel**, and **Power BI** resources.

## Key Features

1. **Upload Any CSV (`src/utils/csvParser.js`)**
   - Drag & drop or browse any `.csv` subscription/churn dataset.
   - Automatic column detection (`churned`, `cancellation_reason`, `plan_type`, `plan_tier`, `monthly_revenue`, `tenure_months`, `customer_segment`, `age_group`, `region`, `support_tickets`, `nps_score`, etc.) plus a manual **Map Columns** modal.
   - Comes pre-loaded with a realistic 450-row sample dataset ([sample_churn_data.csv](public/sample_churn_data.csv)).

2. **Full Churn & Retention Analytics (`src/utils/churnAnalytics.js`)**
   - **Customer Churn & Retention %** and Lost vs Active Monthly Recurring Revenue (MRR).
   - **Reasons for Customer Cancellations** ranked by impact & lost MRR.
   - **Customer Demographics & Segments** (`Individual`, `SMB`, `Mid-Market`, `Enterprise`, Age Groups, Regions).
   - **Monthly vs Yearly Subscription Patterns**, Plan Tiers, Tenure Bands, and Monthly Signups vs Cancellations trends.
   - **At-Risk Active Customer Identification** scored by plan type, tenure, support tickets, and NPS.

3. **AI Retention & Growth Strategist (`src/utils/aiRecommendations.js`)**
   - Built-in data-driven AI engine calculates a **Retention Health Score (0–100)** and generates prioritized recommendations citing exact metrics from your uploaded CSV.
   - Optional **Live Gemini AI Deep-Dive** (enter your own Gemini API key in the UI to generate a custom 30-60-90 day executive memo).

4. **Downloadable Dashboard Exports (`src/utils/exportDashboard.js`)**
   - **HTML Report** (`churn-dashboard-report.html`): standalone, shareable, print-ready report.
   - **PNG Snapshot** (`churn-retention-dashboard.png`): high-resolution visual export of charts & KPIs.
   - **Summary CSV** (`churn-summary-metrics.csv`): aggregated metrics across segments, plans, and reasons.
   - **Print / Save as PDF** via browser print styles.

5. **MySQL, Excel & Power BI Companion Files**
   - [sql/churn_analysis.sql](sql/churn_analysis.sql): MySQL 8+ schema & analytical queries.
   - [docs/EXCEL_POWERBI_GUIDE.md](docs/EXCEL_POWERBI_GUIDE.md): Excel PivotTable & Power BI DAX measures guide.

## Getting Started

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
"# customer_churn_retention" 
