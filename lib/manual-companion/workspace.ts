import { z } from 'zod';
import { costRange } from './analysis';
const text=z.string().max(20000);
const key=z.string().max(160).refine(s=>!['__proto__','constructor','prototype'].includes(s),'Unsupported field name');
const fields=z.record(key,z.string().max(500000)).refine(o=>Object.keys(o).length<=500,'Too many fields').superRefine((o,ctx)=>{
  for(const [k,v] of Object.entries(o))try{
    if(k!=='csv'&&v.length>20000)throw new Error('Field too long');
    if(k.startsWith('weight.')&&v&&!['1','2','3'].includes(v))throw new Error('Invalid weight');
    if(k.startsWith('score.')&&v&&!['1','2','3','4','5'].includes(v))throw new Error('Invalid score');
    // Free-entry fields may contain unfinished drafts. Validate them when calculating,
    // without preventing a person from saving and resuming an incomplete workspace.
  }catch{ctx.addIssue({code:'custom',message:'Unsupported field value',path:[k]});}
});
export const issueStatuses=['Open','Ready to discuss','Follow-up needed','Closed'] as const;
const issue=z.object({id:z.string().max(100),page:text,area:text,question:text,finding:text,owner:text,status:z.enum(issueStatuses),note:text,due:z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/,'Use a date in the form YYYY-MM-DD').optional()}).strict();
const review=z.object({id:z.string().max(100),title:text,url:z.string().max(2000).refine(s=>!s||/^https?:\/\//i.test(s),'Use a public http or https link'),date:z.string().max(30),owner:text,ratings:fields,findings:fields,questions:fields}).strict();
export const workspaceSchema=z.object({version:z.literal(1),fields,done:z.array(z.string().max(100)).max(500),reviews:z.array(review).max(100),issues:z.array(issue).max(500),positions:z.array(z.object({category:text,position:text,reason:text}).strict()).max(100),costs:z.array(z.object({option:text,low:z.string().max(40),mid:z.string().max(40),high:z.string().max(40),payer:text}).strict()).max(100)}).strict();
export type Workspace=z.infer<typeof workspaceSchema>;
export type Review=Workspace['reviews'][number];
export const emptyWorkspace=():Workspace=>({version:1,fields:{},done:[],reviews:[],issues:[],positions:[],costs:[]});
export function importWorkspace(input:string):Workspace {if(input.length>2_000_000)throw new Error('Use a workspace file smaller than 2 MB.');let value:unknown;try{value=JSON.parse(input);}catch{throw new Error('This file is not readable JSON. Your current work is unchanged.');}
  const pending:Array<[unknown,number]>=[[value,0]];while(pending.length){const [node,depth]=pending.pop()!;if(depth>20)throw new Error('The workspace structure is too deeply nested.');if(node&&typeof node==='object')for(const [k,v] of Object.entries(node)){if(['__proto__','constructor','prototype'].includes(k))throw new Error('The file contains an unsupported field name.');pending.push([v,depth+1]);}}
  const result=workspaceSchema.safeParse(value);if(!result.success)throw new Error('This file does not match the current companion format. Your current work is unchanged.');for(const c of result.data.costs)costRange(c.low,c.mid,c.high);return result.data;}
export function safeSourceUrl(value:string|undefined){if(!value)return null;try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}}
