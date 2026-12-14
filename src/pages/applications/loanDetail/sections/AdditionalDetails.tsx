import { LayoutList } from "lucide-react";
import { DataField, INR, InfoSection, TagList, V } from "../ui";

type Props = {
  label: string;
  fields: { label: string; value: unknown }[];
};

/* Product-specific fields jo kisi curated card me nahi aaye. */
export const AdditionalDetails = ({ label, fields }: Props) => (
  fields.length > 0 ? (
    <InfoSection id="additional" icon={LayoutList} accent="#7c3aed" title="Additional Details" subtitle={`${label}-specific information`}>
      {fields.map(({ label: fieldLabel, value }) => {
        if (Array.isArray(value)) {
          return <TagList key={fieldLabel} label={fieldLabel} items={value.map(String).filter(Boolean)} />;
        }
        const formatted =
          typeof value === "number" && /amount|value|cost|price/i.test(fieldLabel) ? INR(value)
          : V(value as string | number | boolean);
        return <DataField key={fieldLabel} label={fieldLabel} value={formatted} mono={typeof value === "number"} />;
      })}
    </InfoSection>
  ) : null
);
