import { expect,it } from "vitest";
import {policyEvidence,DHS_EQUITY_POLICY_URL} from "../lib/ask/policy-evidence";
it("finds policy for long-term service approval without inferring authority from role",()=>{
expect(policyEvidence("What should I consider before approving a long-term service change?")?.sourceUrl).toBe(DHS_EQUITY_POLICY_URL+"#page=3");
expect(policyEvidence("Should I approve a long-term vacation plan?")).toBeUndefined();
});
