"use client";
import { useWorkspaceStorage, type WorkspaceStorage } from "@/components/use-workspace-storage";
import type { AskFeedback } from "@/lib/learning/applied-learning";
import { AskFeedbackContent } from "./ask-feedback-content";
import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ASK_REVIEW_DRAFT_KEY, askFeedbackKey, readAskFeedback } from "@/lib/learning/applied-learning";

const fields = ["What practice or decision do you want to examine?", "What is it meant to accomplish, and what is fixed?", "Who can influence the decision, and whose perspective is missing?", "What patterns might help explain the situation? What evidence or other explanation should you consider?", "What could you change, who needs to be involved, and what support is needed?", "When will you return to the people affected, and what will you ask?"];
const storageKey = "dsd-organizational-culture-workbook-v1";
export function OrganizationalCultureWorkbook() {
  const storage = useWorkspaceStorage("session");
  return <Workbook key={storage.mode} storage={storage} />;
}

function Workbook({ storage }: { storage: WorkspaceStorage }) {
  const router = useRouter(); const id = useId();
  const [values, setValues] = useState<string[]>(() => fields.map(() => ""));
  const [ready, setReady] = useState(false); const [notice, setNotice] = useState(""); const [feedback, setFeedback] = useState<AskFeedback | null>(null);
  useEffect(() => { try { const raw = storage.getItem(storageKey); if (raw) { const saved = JSON.parse(raw); if (Array.isArray(saved) && saved.length === fields.length && saved.every(x => typeof x === "string" && x.length <= 5000)) setValues(saved); } const returned = sessionStorage.getItem(askFeedbackKey("practice", "dsd-organizational-culture")); if (returned) setFeedback(readAskFeedback(returned)); } catch { setNotice("Your earlier notes could not be opened. You can still work here."); } setReady(true); }, [storage]);
  useEffect(() => { if (storage.shared || !ready) return; try { storage.setItem(storageKey, JSON.stringify(values)); } catch { setNotice("Your browser could not keep these notes. Download a copy before leaving."); } }, [storage, values, ready]);
  const text = () => fields.map((field, i) => `${field}\n${values[i] || "Not yet written"}`).join("\n\n");
  const download = (blob: Blob, name: string) => { const href = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = href; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(href), 2000); };
  async function word() { try { const {Document, Packer, Paragraph, TextRun, HeadingLevel} = await import("docx"); const doc = new Document({title:"Examining a workplace practice", sections:[{children:[new Paragraph({heading:HeadingLevel.TITLE,children:[new TextRun({text:"Examining a workplace practice",font:"Arial",bold:true,color:"000000",size:32})]}),...fields.flatMap((field,i)=>[new Paragraph({heading:HeadingLevel.HEADING_2,children:[new TextRun({text:field,font:"Arial",bold:true,color:"000000",size:24})],keepNext:true}),new Paragraph({children:[new TextRun({text:values[i] || "Not yet written",font:"Arial",color:"000000",size:22})]})])]}]}); download(await Packer.toBlob(doc),"workplace-practice.docx"); setNotice("Your Word draft is ready."); } catch { setNotice("The Word draft could not be created. Download the text copy instead."); } }
  function review() { if (!values.some(v=>v.trim())) { setNotice("Add a thought before asking for feedback."); return; } try { sessionStorage.setItem(ASK_REVIEW_DRAFT_KEY, JSON.stringify({kind:"practice-review-v1",question:"Help me examine this workplace practice. What perspectives, evidence and tradeoffs should I consider, and what could strengthen the next step?",attachment:{title:"Examining a workplace practice",text:text(),note:"A learner's working draft."}})); router.push("/ask?learningTopic=organizational-culture-dsd"); } catch { setNotice("Your browser could not carry the draft to Ask. Download or copy the parts you want to discuss."); } }
  function clear() { setValues(fields.map(()=>"")); setFeedback(null); try { storage.removeItem(storageKey); sessionStorage.removeItem(askFeedbackKey("practice", "dsd-organizational-culture")); } catch {} setNotice("Your notes and returned feedback were cleared from this tab."); }
  return <section className="development-work" id="work-tool"><h2>Examine a practice in your work</h2><p>Use a fictional example or leave out identifying details. {storage.shared ? "Download a copy before you leave if you’d like to keep your notes." : "Your notes stay in this browser tab. Download a copy to keep them."} You can review your draft before sending it to Ask.</p>{fields.map((field,i)=><div key={field}><label htmlFor={`${id}-${i}`}>{field}</label><textarea id={`${id}-${i}`} maxLength={5000} value={values[i]} onChange={e=>setValues(previous=>previous.map((v,j)=>j===i?e.target.value:v))}/></div>)}{feedback ? <details open><summary>Feedback from Ask</summary><AskFeedbackContent feedback={feedback} /></details> : null}<div className="development-actions"><button type="button" onClick={review}>Ask for feedback</button><button type="button" onClick={word}>Download Word draft</button><button type="button" onClick={()=>download(new Blob([text()],{type:"text/plain;charset=utf-8"}),"workplace-practice.txt")}>Download text</button><button type="button" onClick={clear}>Clear notes</button></div><p role="status">{notice}</p></section>;
}
