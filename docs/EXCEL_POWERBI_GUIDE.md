# Excel & Power BI Companion Guide

This project includes a full interactive web dashboard (`npm run dev`), MySQL scripts (`sql/churn_analysis.sql`), and this guide for reproducing the analysis in **Excel** and **Power BI**.

---

## 1. Excel Setup

1. **Import Data**: Open `public/sample_churn_data.csv` (or your own CSV) in Excel via **Data > From Text/CSV** and load it as an Excel Table (`Ctrl + T`), naming the table `ChurnData`.
2. **Add Helper Columns**:
   - `Churned_Label`: `=IF([@churned]=1, "Churned", "Retained")`
   - `Tenure_Band`: `=IF([@tenure_months]<=3,"0-3m",IF([@tenure_months]<=6,"4-6m",IF([@tenure_months]<=12,"7-12m","12m+")))`
3. **PivotTables to Build**:
   - **KPI Summary**: Values = `Count of customer_id`, `Sum of churned`, Calculated Field `Churn % = churned / customer_id`.
   - **Cancellation Reasons**: Filter `churned = 1`, Rows = `cancellation_reason`, Values = `Count of customer_id` (% of Column Total).
   - **Monthly vs Yearly**: Rows = `plan_type`, Columns = `Churned_Label`, Values = `Count of customer_id`.
   - **Demographics & Segments**: Rows = `customer_segment` / `age_group` / `region`, Values = `Churn %`.

---

## 2. Power BI DAX Measures

Load `sample_churn_data.csv` into Power BI Desktop and create a `Measures` table with these DAX formulas:

```dax
Total Customers = COUNTROWS(ChurnData)

Churned Customers = CALCULATE(COUNTROWS(ChurnData), ChurnData[churned] = 1)

Retained Customers = CALCULATE(COUNTROWS(ChurnData), ChurnData[churned] = 0)

Churn Rate % = DIVIDE([Churned Customers], [Total Customers], 0)

Retention Rate % = 1 - [Churn Rate %]

Lost MRR = CALCULATE(SUM(ChurnData[monthly_revenue]), ChurnData[churned] = 1)

Active MRR = CALCULATE(SUM(ChurnData[monthly_revenue]), ChurnData[churned] = 0)

Avg Tenure (Months) = AVERAGE(ChurnData[tenure_months])
```

### Recommended Power BI Visuals
- **Card Visuals**: `Churn Rate %`, `Total Customers`, `Churned Customers`, `Lost MRR`.
- **Bar Chart**: `Churned Customers` by `cancellation_reason` (filtered to `churned = 1`).
- **Clustered Column Chart**: `Churn Rate %` by `plan_type` (Monthly vs Yearly) and `plan_tier`.
- **Matrix / Heatmap**: `customer_segment` vs `age_group` with `Churn Rate %` conditional formatting.
- **Line Chart**: Monthly trend of Signups (`signup_date`) vs Cancellations (`cancel_date`).
