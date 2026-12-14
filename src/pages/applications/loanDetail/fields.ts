import type { PersonalLoan } from "../../../api/personalLoans";

/* Section flags drive both the nav and the "Additional details" filter. */
export type SectionFlags = {
  salaried: boolean;
  business: boolean;
  professional: boolean;
  lease: boolean;
  buyingProperty: boolean;
  isBiz: boolean;
  liabilities: boolean;
  coApplicant: boolean;
};

/*
Fields that already have their own card. Everything else falls into the
dynamic "Additional details" section.
*/
export const buildDisplayedFields = (
  loan: PersonalLoan | null,
  flags: SectionFlags
): Set<string> => new Set([
  "_id", "user", "__v", "loanType", "loanAmount", "loanTenure", "status", "createdAt", "updatedAt",
  "fullName", "mobile", "email", "dob", "panNumber", "state", "city", "pincode", "residenceStatus",
  /* Co-applicant apne section me dikhta hai — "Additional" me dobara nahi. */
  "coApplicantFullName", "coApplicantMobile", "coApplicantEmail", "coApplicantDob",
  "coApplicantPan", "coApplicantIncome", "coApplicantEmi",
  // Curated above (credit block, channel, timeline) — keep them out of "Additional".
  "creditScore", "creditEligible", "creditScoreCheckedAt", "creditEligibilityExpiresAt",
  "applicationNo", "franchise", "franchiseCode", "adminNote", "approvedBy", "approvedAt", "rejectedAt",
  ...(flags.salaried ? [
    "employmentType", "companyName", "companyType", "monthlySalary", "salaryReceivedAs", "salaryBankName",
    ...(loan?.companyType === "Other" ? ["companyTypeOther"] : []),
    ...(loan?.salaryReceivedAs === "Other" ? ["salaryReceivedAsOther"] : []),
    ...(loan?.salaryBankName === "Other" ? ["salaryBankOther"] : []),
  ] : []),
  ...(flags.business ? [
    "employmentType", "businessName", "businessType", "natureOfBusiness", "industryType", "subIndustry",
    "gstNumber", "companyPanNumber", "businessEstablishedDate", "businessPlaceStatus", "businessState",
    "businessCity", "businessPincode", "transactionBankName", "transactionBanks",
    ...(loan?.businessType === "Other" ? ["businessTypeOther"] : []),
    ...(loan?.natureOfBusiness === "Other" ? ["natureOfBusinessOther"] : []),
    ...(loan?.industryType === "Other" ? ["industryTypeOther"] : []),
    ...(loan?.businessPlaceStatus === "Other" ? ["businessPlaceStatusOther"] : []),
    "lastYearTurnover", "last2YearsTurnover", "lastYearNetIncome", "last2YearsNetIncome",
  ] : []),
  ...(flags.professional ? [
    "employmentType", "profession", "businessPlaceStatus", "businessPlaceStatusOther",
    "businessState", "businessCity", "businessPincode", "businessPincodeOther",
    "transactionBankName", "transactionBankDisplayName", "transactionBankOther", "transactionBanks",
    "currentYearTurnover", "priorYearTurnover", "currentYearNetIncome", "previousYearNetIncome",
  ] : []),
  ...(flags.lease ? [
    "monthlyLeaseIncome", "totalLeaseAmount", "leasePropertyDuration", "leasePropertyMarketValue",
    "leasePropertyAge", "leasePropertyState", "leasePropertyCity", "leasePropertyPincode",
  ] : []),
  ...(flags.buyingProperty ? [
    "buyingPropertyType", "buyingPropertyMarketValue", "buyingPropertyAge", "buyingPropertyState",
    "buyingPropertyCity", "buyingPropertyPincode",
    ...(loan?.buyingPropertyType === "Other" ? ["buyingPropertyTypeOther"] : []),
  ] : []),
  ...(flags.isBiz ? [
    "businessName", "businessType", "businessVintage", "gstNumber", "udyamNumber", "companyName", "companyType",
    "currentYearTurnover", "priorYearTurnover", "lastYearTurnover", "currentYearNetIncome", "previousYearNetIncome",
    ...(loan?.companyType === "Other" ? ["companyTypeOther"] : []),
  ] : []),
  ...(flags.liabilities ? [
    "existingEMI", "existingLoanAmount", "existingBanks", "otherBankList", "existingLoanTypes", "otherLoanList",
  ] : []),
]);

/* In-page section links, in display order. */
export const buildNavItems = (flags: SectionFlags & { extra: boolean }) => [
  { id: "applicant", label: "Applicant" },
  ...(flags.coApplicant ? [{ id: "co-applicant", label: "Co-applicant" }] : []),
  ...(flags.salaried ? [{ id: "employment", label: "Employment" }] : []),
  ...(flags.business
    ? [{ id: "business", label: "Business" }, { id: "business-financials", label: "Financials" }]
    : []),
  ...(flags.professional
    ? [{ id: "professional", label: "Professional" }, { id: "professional-financials", label: "Financials" }]
    : []),
  ...(flags.lease ? [{ id: "lease-property", label: "Lease Property" }] : []),
  ...(flags.buyingProperty ? [{ id: "buying-property", label: "Property" }] : []),
  ...(flags.isBiz
    ? [{ id: "biz-info", label: "Business Info" }, { id: "biz-financials", label: "Financial Details" }]
    : []),
  ...(flags.extra ? [{ id: "additional", label: "Additional" }] : []),
  ...(flags.liabilities ? [{ id: "liabilities", label: "Liabilities" }] : []),
  { id: "timeline", label: "Timeline" },
];
