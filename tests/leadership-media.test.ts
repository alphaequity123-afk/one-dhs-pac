import { readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { deepCourses, absorbedBy } from '../lib/leadership/deep';
import { courses, guidedLessons, podcasts } from '../lib/leadership/collection';
import CoursePage from '../app/learn/leadership/courses/[slug]/page';
import Listen from '../app/learn/leadership/courses/listen';

const normalize = (s: string) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
describe('current leadership media and legacy bookmarks', () => {
  it('requires all 36 current recordings with matching transcripts and timed captions', () => {
    expect(deepCourses).toHaveLength(36);
    for (const c of deepCourses) {
      const dir = join('public/learning-media/leading-others/deep', c.id);
      expect(statSync(join(dir, 'audio.mp3')).size, c.id).toBeGreaterThan(1000);
      const transcript = readFileSync(join(dir, 'transcript.txt'), 'utf8');
      const expected = [c.title, ...c.media.script.map(t => c.media.kind === 'conversation' ? `${t.role}: ${t.text}` : t.text)].join(' ');
      expect(normalize(transcript), c.id).toBe(normalize(expected));
      const captions = readFileSync(join(dir, 'captions.vtt'), 'utf8');
      expect(captions.startsWith('WEBVTT'), c.id).toBe(true);
      expect(captions, c.id).toMatch(/\d{2}:\d{2}:\d{2}\.\d{3} --> \d{2}:\d{2}:\d{2}\.\d{3}/);
      const words = captions.split(/\r?\n/).filter(l => l.trim() && l !== 'WEBVTT' && !l.includes('-->') && !/^\d+$/.test(l)).join(' ');
      expect(normalize(words), c.id).toBe(normalize(c.media.script.map(t => t.text).join(' ')));
    }
  });
  it('redirects every replaced legacy course to its current course', async () => {
    const replaced = courses.filter(c => absorbedBy(c.id));
    expect(replaced).toHaveLength(68);
    for (const c of replaced) {
      try { await CoursePage({ params: Promise.resolve({ slug: c.id }) }); throw Error('Expected redirect'); }
      catch (error) { expect((error as { digest?: string }).digest, c.id).toContain(`/learn/leadership/courses/${absorbedBy(c.id)!.id}`); }
    }
  });
  it('keeps complete written lessons and conversations available on all five retained legacy courses', async () => {
    const retained = courses.filter(c => !absorbedBy(c.id));
    expect(retained).toHaveLength(5);
    for (const c of retained) {
      const html = renderToStaticMarkup(await CoursePage({ params: Promise.resolve({ slug: c.id }) }));
      const lesson = guidedLessons.find(l => l.id === c.id)!;
      for (const paragraph of lesson.paragraphs) expect(html, c.id).toContain(renderToStaticMarkup(paragraph));
      for (const turn of podcasts.find(p => p.courseIds.includes(c.id))?.turns ?? []) expect(html, c.id).toContain(renderToStaticMarkup(turn.text));
      for (const match of html.matchAll(/<(?:audio|track)[^>]+src="([^"]+)"/g)) expect(existsSync(join('public', match[1])), match[1]).toBe(true);
      expect(html).not.toContain('Browse all 73 courses');
    }
  });
  it('shows the transcript without an unusable player when audio is unavailable', () => {
    const html = renderToStaticMarkup(createElement(Listen, { src: '/missing.mp3', captions: '/missing.vtt', title: 'Lesson', available: false, children: 'Complete written lesson' }));
    expect(html).not.toContain('<audio');
    expect(html).toContain('Audio is unavailable');
    expect(html).toContain('<details open="">');
    expect(html).toContain('Complete written lesson');
  });
});
