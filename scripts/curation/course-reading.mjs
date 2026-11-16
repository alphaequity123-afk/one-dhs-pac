/** Plain-text serialization of instructional structure. Labels clarify the existing task; answer text is unchanged. */
export const joinReading = values => values.flat(Infinity).filter(v => typeof v === 'string' && v.trim()).join('\n\n');
const join = joinReading;
export function sourceReading(pack) {
  return join(['Sources', (pack.sources ?? []).map(s => join([s.title, s.note, s.href ? `(${s.href})` : '']))]);
}
export function blockReading(block) {
  switch (block.type) {
    case 'image': return join([block.caption]);
    case 'text': case 'statement': return join([block.heading, block.body]);
    case 'list': return join([block.heading, (block.items ?? []).map((text, i) => `${block.ordered ? `${i + 1}.` : '•'} ${text}`)]);
    case 'accordion': return join([block.heading, (block.items ?? []).map(item => [item.title, item.body])]);
    case 'tabs': return join([block.heading, (block.tabs ?? []).map(tab => [tab.label, tab.body])]);
    case 'flashcards': return join([block.heading, (block.cards ?? []).map(card => ['Prompt', card.front, 'Explanation', card.back])]);
    case 'timeline': return join([block.heading, (block.events ?? []).map(event => [join([event.year, event.title]), event.body])]);
    case 'quote': return join([block.text, block.cite]);
    case 'artifact': return join([block.label, block.title, block.summary, (block.fields ?? []).map(field => [field.label, field.value]), block.action]);
    case 'knowledgeCheck': return join([
      'Check your understanding', block.question,
      (block.options ?? []).map((option, i) => `Option ${i + 1}: ${option.text}`),
      'Answer review', (block.options ?? []).filter(option => option.correct).map(option => `Correct response: ${option.text}`),
      'Feedback for the correct response', block.feedbackCorrect,
      'Feedback for another response', block.feedbackIncorrect,
    ]);
    case 'sorting': return join([
      block.heading, 'Available categories', block.categories,
      'Items to categorize', (block.items ?? []).map((item, i) => `${i + 1}. ${item.text}`),
      'Answer review', (block.items ?? []).map(item => [item.text, `Category: ${item.category}`]),
    ]);
    case 'leaderMove': return join([block.heading, 'Within your responsibility', block.control, 'What could go wrong', block.failure, 'A next step', block.next]);
    default: throw new Error(`Unmapped instructional block: ${block.type}`);
  }
}
export function lessonReading(lesson, pack) {
  const objectives = [...new Set([lesson.learning?.objective, ...(lesson.learning?.objectives ?? [])].filter(value => typeof value === 'string' && value.trim()))];
  return join([
    lesson.summary, (lesson.blocks ?? []).map(blockReading),
    objectives.length > 1 ? 'Learning objectives' : 'Learning objective', objectives,
    'Key points', lesson.learning?.takeaways,
    'Practice and reflection', lesson.learning?.evidence, lesson.learning?.appliedNextStep,
    'Practice situation', lesson.scenario?.context, lesson.scenario?.prompt,
    lesson.scenario?.options?.map((option, i) => [
      `Option ${i + 1}${option.recommended ? ' — recommended response' : ''}: ${option.label}`,
      'Response to this choice', option.response,
    ]),
    'Applying the learning', lesson.transfer?.prompt, lesson.transfer?.options,
    sourceReading(pack),
  ]);
}
