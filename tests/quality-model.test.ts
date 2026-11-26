import { describe, expect, it } from 'vitest';
import { feedbackTarget, shouldReopen, validDecision } from '../lib/quality/model';
import { publicAddress, sourceUrl } from '../lib/quality/public-source';
import { compareEvaluations, SYNTHETIC_CASES, structuralPass, type EvaluationAnswer } from '../lib/quality/evaluation';
import { parseEvaluation } from '../lib/quality/evaluation-import';
const good:EvaluationAnswer={answer:'Use the source.[1]',citations:[{n:1,slug:'source'}],firstTextMs:1000,totalMs:2000};
describe('quality evidence and boundaries',()=>{
  it('limits feedback to categories and supported page references',()=>{
    expect(feedbackTarget('ask','ask')).toBe(true);expect(feedbackTarget('resource','sample-resource')).toBe(true);
    for(const target of ['/manage/private','/library?name=Alice','https://other.example','/r/person@example.org'])expect(feedbackTarget('page',target)).toBe(false);
  });
  it('requires a substantive decision note and reopens persistent or changed evidence',()=>{
    expect(validDecision('resolved','Fixed')).toBe(false);expect(validDecision('published','Reviewed a source.')).toBe(false);
    expect(validDecision('accepted','Compare both complete readings.')).toBe(true);
    expect(shouldReopen('resolved','a','a')).toBe(true);expect(shouldReopen('dismissed','a','a')).toBe(false);expect(shouldReopen('dismissed','a','b')).toBe(true);
  });
  it('rejects private, local, metadata, reserved and mapped addresses',()=>{
    for(const address of ['127.0.0.1','10.0.0.1','172.16.3.2','192.168.1.1','169.254.169.254','100.64.0.1','::1','::ffff:127.0.0.1','fc00::1','fe80::1','2001:db8::1','2002:7f00:1::'])expect(publicAddress(address),address).toBe(false);
    expect(publicAddress('8.8.8.8')).toBe(true);expect(publicAddress('2606:4700:4700::1111')).toBe(true);
    for(const url of ['file:///etc/passwd','https://user:secret@example.org','http://localhost','https://example.org:8443','http://database.railway.internal'])expect(()=>sourceUrl(url)).toThrow();
  });
  it('treats broken citation references as regressions without inventing factual accuracy scores',()=>{
    const bad={...good,answer:'Unsupported.[2]'};expect(structuralPass(bad)).toBe(false);
    const result=compareEvaluations([{id:'case',family:'technology-partners',question:'Test',reviewFocus:'Evidence',baseline:good,candidate:bad}]);
    expect(result.structuralRegressions).toEqual(['case']);expect(result.reviewRequired).toBe(true);expect(result.automaticPromotionAllowed).toBe(false);
  });
  it('covers eleven families and edge cases, and recalculates imported results',()=>{
    expect(new Set(SYNTHETIC_CASES.map(c=>c.family).filter(Boolean)).size).toBe(11);
    const report={suiteVersion:'2026-11-26.v1',syntheticOnly:true,baseline:'https://current.example',candidate:'https://candidate.example',summary:{automaticPromotionAllowed:true},results:SYNTHETIC_CASES.map(c=>({...c,baseline:good,candidate:good}))};
    expect(parseEvaluation(report).summary.automaticPromotionAllowed).toBe(false);
    expect(()=>parseEvaluation({...report,results:report.results.slice(1)})).toThrow();
    expect(()=>parseEvaluation({...report,results:report.results.map((c,i)=>i===0?{...c,question:'A real staff question'}:c)})).toThrow();
  });
  it('marks same-endpoint comparisons as calibration and reports paired latency degradation',()=>{
    const pairs=SYNTHETIC_CASES.map(c=>({...c,baseline:good,candidate:{...good,firstTextMs:3000}}));
    const result=compareEvaluations(pairs,true);expect(result.calibration).toBe(true);expect(result.latencyRegression).toBe(true);expect(result.medianPairedFirstTextDeltaMs).toBe(2000);
    expect(result.pairedBootstrap95PercentIntervalMs).toEqual([2000,2000]);
  });
});
