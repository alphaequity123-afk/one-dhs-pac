import { describe, expect, it } from 'vitest';
// @ts-expect-error The shared serialization utility is intentionally plain JavaScript.
import { lessonReading } from '../scripts/curation/course-reading.mjs';

describe('searchable lesson objectives', () => {
  it('includes every objective once while retaining a distinct summary objective', () => {
    const result = lessonReading({ learning: { objective: 'Understand the decision.', objectives: ['Understand the decision.', 'Compare the evidence.', 'Explain the limits.'] } }, {});
    expect(result).toContain('Learning objectives\n\nUnderstand the decision.\n\nCompare the evidence.\n\nExplain the limits.');
    expect(result.split('Understand the decision.')).toHaveLength(2);
  });
  it('supports plural-only and legacy singular lessons', () => {
    expect(lessonReading({learning:{objectives:['One.', 'Two.']}}, {})).toContain('One.\n\nTwo.');
    expect(lessonReading({learning:{objective:'One.'}}, {})).toContain('Learning objective\n\nOne.');
  });
  it('does not change assessment choices or answer labels', () => {
    const block={type:'knowledgeCheck',question:'Which?',options:[{text:'Keep this exact.',correct:true},{text:'A distractor.',correct:false}]};
    const result=lessonReading({blocks:[block],learning:{objectives:['Compare.', 'Explain.']}}, {});
    expect(result).toContain('Option 1: Keep this exact.');
    expect(result).toContain('Option 2: A distractor.');
    expect(result).toContain('Correct response: Keep this exact.');
  });
});
