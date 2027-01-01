// Each prompt links the narrated experience to a second decision in the guided lesson.
export const bridges = [
  ["How do everyday decisions affect access?", "Explore the policy and the tools behind the six goals.", "Explore the toolkit", "/learn/equity-toolkit/practice"],
  ["Who is still waiting for support?", "Before changing reimbursement rates, compare provider availability with what people say happened after approval. Check whether waits fell for the people facing the longest delays.", "Review a service barrier", "/equity-review"],
  ["What can people still change?", "Before inviting comments on a proposed rule, name one choice that remains open. Plan how to explain which suggestions changed it and why.", "Prepare for a community conversation", "/minnesota-communities/prepare"],
  ["How does opportunity travel?", "Follow one opportunity from onboarding to advancement. Look for people who only heard about it after a selection was made. Try a wider invitation and see who participates.", "Plan an equity review", "/equity-review"],
  ["Where can someone practice a new skill?", "When choosing who gets access to advanced training, include time to practice with a colleague. Return to a real decision and ask what the learner can now do differently.", "Choose a team activity", "/learn/leadership/team-kits"],
  ["Who can compete for the contract, and who can use the service?", "Review both sides of the purchase with procurement partners. Look for barriers in outreach and bidding, then test what people can actually do with the service.", "Examine a draft document", "/equity-review/analyze"],
  ["Can the person complete the whole task?", "Try a fictional notice from the first sentence to confirmation of receipt. Check where language, format or a deadline makes the next step difficult.", "Explore the CLAS Standards", "/learn/clas"]
] as const;
