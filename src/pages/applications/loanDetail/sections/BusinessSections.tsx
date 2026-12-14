import { Building2, TrendingDown } from "lucide-react";
import { DT, Fields, InfoSection, TagList, V } from "../ui";
import type { SectionProps } from "./shared";

/* Self-employed business cards. */
export const BusinessSections = ({
  loan, flags, transactionBanks, transactionBankDisplayName,
}: SectionProps) => (
  flags.business ? (
    <>
      <InfoSection id="business" icon={Building2} accent="#0d9488" title="Business Details" subtitle="Self-employed business information">
        <Fields items={[
          { label: "Employment Type", value: loan.employmentType },
          { label: "Business Name", value: loan.businessName },
          { label: "Business Type", value: loan.businessType, other: loan.businessTypeOther },
          { label: "Nature of Business", value: loan.natureOfBusiness, other: loan.natureOfBusinessOther },
          { label: "Industry Type", value: loan.industryType, other: loan.industryTypeOther },
          { label: "Sub Industry", value: loan.subIndustry, show: Boolean(V(loan.subIndustry)) },
          { label: "GST Number", value: loan.gstNumber, mono: true },
          { label: "Company PAN", value: loan.companyPanNumber, mono: true },
          { label: "Business Established", value: DT(loan.businessEstablishedDate) },
          { label: "Business Place Status", value: loan.businessPlaceStatus, other: loan.businessPlaceStatusOther },
          { label: "Business State", value: loan.businessState },
          { label: "Business City", value: loan.businessCity },
          { label: "Business Pincode", value: loan.businessPincode, mono: true },
          { label: "Transaction Bank Selection", value: transactionBankDisplayName },
        ]} />
        <TagList label="Transaction Banks" items={transactionBanks} />
      </InfoSection>
      <InfoSection id="business-financials" icon={TrendingDown} accent="#d97706" title="Business Financials" subtitle="Annual turnover and net income">
        <Fields items={[
          { label: "Last Year Turnover", value: loan.lastYearTurnover, money: true, highlight: true },
          { label: "Last 2 Years Turnover", value: loan.last2YearsTurnover, money: true },
          { label: "Last Year Net Income", value: loan.lastYearNetIncome, money: true, highlight: true },
          { label: "Last 2 Years Net Income", value: loan.last2YearsNetIncome, money: true },
        ]} />
      </InfoSection>
    </>
  ) : null
);

/* Standalone business-loan cards. */
export const BusinessLoanSections = ({ loan, flags }: SectionProps) => (
  flags.isBiz ? (
    <>
      <InfoSection id="biz-info" icon={Building2} accent="#0d9488" title="Business Information" subtitle="Company and registration details">
        <Fields items={[
          { label: "Business Name", value: loan.businessName },
          { label: "Business Type", value: loan.businessType },
          { label: "Business Vintage", value: loan.businessVintage },
          { label: "GST Number", value: loan.gstNumber, mono: true },
          { label: "Udyam Number", value: loan.udyamNumber, mono: true },
          { label: "Company Name", value: loan.companyName },
          { label: "Company Type", value: loan.companyType, other: loan.companyTypeOther },
        ]} />
      </InfoSection>
      <InfoSection id="biz-financials" icon={TrendingDown} accent="#d97706" title="Financial Details" subtitle="Annual turnover and net income">
        <Fields items={[
          { label: "Current Year Turnover", value: loan.currentYearTurnover, money: true, highlight: true },
          { label: "Prior Year Turnover", value: loan.priorYearTurnover, money: true },
          { label: "Last Year Turnover", value: loan.lastYearTurnover, money: true },
          { label: "Current Year Net Income", value: loan.currentYearNetIncome, money: true, highlight: true },
          { label: "Previous Year Net Income", value: loan.previousYearNetIncome, money: true },
        ]} />
      </InfoSection>
    </>
  ) : null
);
