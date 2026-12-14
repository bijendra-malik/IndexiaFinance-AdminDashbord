import { CreditCard } from "lucide-react";
import { DataField, INR, InfoSection, TagList } from "../ui";
import type { SectionProps } from "./shared";

/* Existing loans aur EMI obligations. */
export const LiabilitiesSection = ({ loan, flags, existingBanks, existingLoans }: SectionProps) => (
  flags.liabilities ? (
    <InfoSection id="liabilities" icon={CreditCard} accent="#dc2626" title="Existing Liabilities" subtitle="Current running loans and monthly EMI obligations">
      <DataField label="Monthly EMI" value={INR(loan.existingEMI)} />
      <DataField label="Total Loan Outstanding" value={INR(loan.existingLoanAmount)} />
      <TagList label="Banks with Existing Loans" items={existingBanks} />
      <TagList label="Existing Loan Types" items={existingLoans} />
    </InfoSection>
  ) : null
);
