import { currentUnit } from "@/lib/unit";
import Review from "./review";
export const metadata = { title: "Shared decision review" };
export default function SharedDecisionReview() {
  const unit = currentUnit();
  return <Review unit={unit.id} />;
}
