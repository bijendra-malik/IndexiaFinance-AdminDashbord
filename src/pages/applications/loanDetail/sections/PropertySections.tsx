import { Building2 } from "lucide-react";
import { Fields, InfoSection, V } from "../ui";
import type { SectionProps } from "./shared";

/* Lease property aur buying property cards. */
export const PropertySections = ({ loan, flags }: SectionProps) => (
  <>
    {flags.lease && (
      <InfoSection id="lease-property" icon={Building2} accent="#0891b2" title="Lease Property Details" subtitle="Property being leased and rental income">
        <Fields items={[
          { label: "Monthly Lease Income", value: loan.monthlyLeaseIncome, money: true, highlight: true },
          { label: "Total Lease Amount", value: loan.totalLeaseAmount, money: true },
          { label: "Lease Duration", value: loan.leasePropertyDuration ? `${loan.leasePropertyDuration} years` : null },
          { label: "Property Market Value", value: loan.leasePropertyMarketValue, money: true, highlight: true },
          { label: "Property Age", value: loan.leasePropertyAge ? `${loan.leasePropertyAge} years` : null },
          { label: "Property State", value: loan.leasePropertyState },
          { label: "Property City", value: loan.leasePropertyCity },
          { label: "Property Pincode", value: loan.leasePropertyPincode, mono: true },
        ]} />
      </InfoSection>
    )}

    {flags.buyingProperty && (
      <InfoSection id="buying-property" icon={Building2} accent="#7c3aed" title="Property Details" subtitle="Property being purchased / mortgaged">
        <Fields items={[
          { label: "Property Type", value: loan.buyingPropertyType, other: loan.buyingPropertyTypeOther },
          { label: "Market Value", value: loan.buyingPropertyMarketValue, money: true, highlight: true },
          { label: "Property Age", value: V(loan.buyingPropertyAge) ? `${loan.buyingPropertyAge} years` : null },
          { label: "State", value: loan.buyingPropertyState },
          { label: "City", value: loan.buyingPropertyCity },
          { label: "Pincode", value: loan.buyingPropertyPincode, mono: true },
        ]} />
      </InfoSection>
    )}
  </>
);
