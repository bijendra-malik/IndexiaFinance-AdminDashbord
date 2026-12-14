import { Briefcase, TrendingDown } from "lucide-react";
import { Fields, InfoSection, otherValue, TagList, V } from "../ui";
import type { SectionProps } from "./shared";

/* Salaried employment card. */
export const EmploymentSections = ({ loan, flags }: SectionProps) => (
  flags.salaried ? (
    <InfoSection id="employment" icon={Briefcase} accent="#0d9488" title="Employment & Salary" subtitle="Salaried employment details">
      <Fields items={[
        { label: "Employment Type", value: loan.employmentType },
        { label: "Company Name", value: loan.companyName },
        { label: "Company Type", value: loan.companyType, other: loan.companyTypeOther },
        { label: "Monthly Salary", value: loan.monthlySalary, money: true, highlight: true },
        { label: "Salary Received As", value: loan.salaryReceivedAs, other: loan.salaryReceivedAsOther },
        { label: "Salary Bank", value: loan.salaryBankName, other: loan.salaryBankOther },
      ]} />
    </InfoSection>
  ) : null
);

/* Self-employed professional cards. */
export const ProfessionalSections = ({
  loan, flags, transactionBanks, transactionBankDisplayName,
}: SectionProps) => (
  flags.professional ? (
    <>
      <InfoSection id="professional" icon={Briefcase} accent="#0d9488" title="Professional Details" subtitle="Self-employed professional information">
        <Fields items={[
          { label: "Employment Type", value: loan.employmentType },
          { label: "Profession", value: loan.profession },
          { label: "Business Place Status", value: loan.businessPlaceStatus, other: loan.businessPlaceStatusOther, otherFallback: "Not specified" },
          { label: "Business State", value: loan.businessState },
          { label: "Business City", value: loan.businessCity },
          { label: "Business Pincode", value: otherValue(loan.businessPincode, loan.businessPincodeOther, "Not specified") ?? V(loan.businessPincodeOther), mono: true },
          { label: "Transaction Bank Selection", value: transactionBankDisplayName },
          { label: "Other Transaction Bank", value: loan.transactionBankOther, show: Boolean(V(loan.transactionBankOther)) },
        ]} />
        <TagList label="Transaction Banks" items={transactionBanks} />
      </InfoSection>
      <InfoSection id="professional-financials" icon={TrendingDown} accent="#d97706" title="Professional Financials" subtitle="Annual turnover and net income">
        <Fields items={[
          { label: "Current Year Turnover", value: loan.currentYearTurnover, money: true, highlight: true },
          { label: "Prior Year Turnover", value: loan.priorYearTurnover, money: true },
          { label: "Current Year Net Income", value: loan.currentYearNetIncome, money: true, highlight: true },
          { label: "Previous Year Net Income", value: loan.previousYearNetIncome, money: true },
        ]} />
      </InfoSection>
    </>
  ) : null
);
