import type { PersonalLoan } from "../../../../api/personalLoans";
import type { SectionFlags } from "../fields";

/* Detail section components ko yahi values chahiye hoti hain. */
export type SectionProps = {
  loan: PersonalLoan;
  flags: SectionFlags;
  transactionBanks: string[];
  transactionBankDisplayName: string | null;
  existingBanks: string[];
  existingLoans: string[];
  creditScoreText: string;
  creditEligibilityText: string;
  creditExpiryText: string | null;
  channelText: string;
  applicationNo: string;
};
