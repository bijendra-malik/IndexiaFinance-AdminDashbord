import type { EligibilityCheck } from "../../api/eligibilityChecks";

/*
==========================================
Eligibility CSV export

One column list for both export buttons (the whole filtered set and the bulk
selection), so the file always matches what the table shows.
==========================================
*/

const CSV_COLUMNS: [string, (check: EligibilityCheck) => string][] = [
  ["Check No", (check) => check.checkNo],
  ["Applicant", (check) => check.name],
  ["Mobile", (check) => check.mobile],
  ["Email", (check) => check.email],
  ["Age", (check) => (check.age !== null ? String(check.age) : "")],
  ["Occupation", (check) => check.occupation],
  ["Product", (check) => check.productLabel],
  ["Monthly Income", (check) => String(check.monthlyIncome)],
  ["Net Income", (check) => String(check.netIncome)],
  ["Result", (check) => (check.eligible ? "Eligible" : "Not eligible")],
  ["Reason", (check) => check.reason ?? ""],
  ["Max Loan", (check) => (check.maxLoanAmount !== null ? String(check.maxLoanAmount) : "")],
  ["Monthly EMI", (check) => (check.monthlyEmi !== null ? String(check.monthlyEmi) : "")],
  ["ROI %", (check) => (check.roi !== null ? String(check.roi) : "")],
  ["Tenure (months)", (check) => (check.tenureMonths !== null ? String(check.tenureMonths) : "")],
  ["Checked At", (check) => (check.checkedAt ? new Date(check.checkedAt).toISOString() : "")],
];

const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

export const saveEligibilityCsv = (rows: EligibilityCheck[]) => {
  const csv = [
    CSV_COLUMNS.map(([heading]) => csvCell(heading)).join(","),
    ...rows.map((check) => CSV_COLUMNS.map(([, pick]) => csvCell(pick(check))).join(",")),
  ].join("\r\n");

  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `eligibility-checks-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};
