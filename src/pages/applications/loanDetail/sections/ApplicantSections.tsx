import { User, Users } from "lucide-react";
import { DT, Fields, InfoSection } from "../ui";
import type { SectionProps } from "./shared";

/* Applicant aur co-applicant cards. */
export const ApplicantSections = ({
  loan, flags, creditScoreText, creditEligibilityText, creditExpiryText, channelText, applicationNo,
}: SectionProps) => (
  <>
    <InfoSection id="applicant" icon={User} accent="#066a9c" title="Applicant Information" subtitle="Personal identification and contact details">
      <Fields items={[
        { label: "Full Name", value: loan.fullName },
        { label: "Mobile Number", value: loan.mobile, mono: true, tel: true },
        { label: "Email Address", value: loan.email, mail: true },
        { label: "Date of Birth", value: DT(loan.dob) },
        { label: "PAN Number", value: loan.panNumber, mono: true },
        { label: "Aadhaar Number", value: loan.aadhaarNumber ?? loan.aadhaar, mono: true },
        { label: "Residence Status", value: loan.residenceStatus },
        { label: "State", value: loan.state },
        { label: "City", value: loan.city },
        { label: "Pincode", value: loan.pincode, mono: true },
        { label: "Credit Score (at apply)", value: creditScoreText, highlight: true },
        { label: "Credit Eligibility", value: creditEligibilityText },
        { label: "Score Checked On", value: DT(loan.creditScoreCheckedAt) },
        { label: "Eligibility Valid Until", value: creditExpiryText },
        { label: "Application Source", value: channelText },
        { label: "Application No", value: applicationNo, mono: true },
      ]} />
    </InfoSection>

    {flags.coApplicant && (
      <InfoSection id="co-applicant" icon={Users} accent="#7c3aed" title="Co-applicant Details" subtitle="Details shared for this application">
        <Fields items={[
          { label: "Full Name", value: loan.coApplicantFullName },
          { label: "Mobile Number", value: loan.coApplicantMobile, mono: true, tel: true },
          { label: "Email Address", value: loan.coApplicantEmail, mail: true },
          { label: "Date of Birth", value: DT(loan.coApplicantDob) },
          { label: "PAN Number", value: loan.coApplicantPan, mono: true },
          { label: "Monthly Income", value: loan.coApplicantIncome, money: true, highlight: true },
          { label: "Existing EMI", value: loan.coApplicantEmi, money: true },
        ]} />
      </InfoSection>
    )}
  </>
);
