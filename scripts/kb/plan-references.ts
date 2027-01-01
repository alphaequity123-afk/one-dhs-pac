const replaced="https://mn.gov/olmstead/assets/Minnesota%20Olmstead%20Plan%20-%20September%202026_tcm1143-768001.pdf";
const pdf="https://mn.gov/olmstead/assets/Minnesota-Olmstead-Plan_tcm1143-778063.pdf";
// Keep the reading and the lesson source list aligned on every rebuild.
export function currentPlanText(text:string){
  return text.replaceAll("Its update page identifies a new plan document as a draft. The document describes possible future goals and processes.","The Olmstead Subcabinet approved Minnesota’s plan on December 11, 2026. It sets agency goals and describes data projects.").replaceAll("Proposed Minnesota Olmstead Plan: September 2026","Minnesota’s Olmstead Plan · December 2026").replaceAll("Minnesota Olmstead Plan, September 2026","Minnesota’s Olmstead Plan · December 2026").replaceAll(replaced,pdf).replace(/The OIO update page identifies this as a draft\.[^\n]*/g,"Approved December 11, 2026. Check individual service decisions against applicable rules and current program guidance.").replaceAll("Provides current update information and proposed plan materials.","Provides information about how the plan was developed.");
}
