import {describe,it,expect} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ManualCompanion} from '@/components/manual-companion';
describe('companion publication and navigation',()=>{
 it('hides archived guides and downloads at a direct manual deep link',()=>{const html=renderToStaticMarkup(createElement(ManualCompanion,{initialSection:'manual',initialPage:'cm',publication:[]}));expect(html).toContain('This job aid is not currently available');expect(html).not.toContain('Download Word');expect(html).not.toContain('Questions for equity-centered practice');});
 it('uses the canonical current guide when the owner has changed content',()=>{const html=renderToStaticMarkup(createElement(ManualCompanion,{initialSection:'manual',initialPage:'cm',publication:[{id:'cm',title:'Current owner title',summary:'Current owner summary',changed:true}]}));expect(html).toContain('Current owner title');expect(html).toContain('/r/manual-companion-cm');expect(html).not.toContain('Questions for equity-centered practice');});
 it('keeps the reviewed unchanged guide and all six genuine export formats',()=>{const html=renderToStaticMarkup(createElement(ManualCompanion,{initialSection:'manual',initialPage:'cm',publication:[{id:'cm',title:'Guide',summary:'Guide',changed:false}]}));for(const format of ['docx','xlsx','pptx','pdf','html','txt'])expect(html).toContain(`format=${format}`);expect(html).toContain('Questions for equity-centered practice');});
 it('does not advertise unavailable guides in training',()=>{const html=renderToStaticMarkup(createElement(ManualCompanion,{initialSection:"training",publication:[]}));expect(html).not.toContain('/api/downloads/manual-companion/');});
 it('unrecognized section inputs safely start at the beginning',()=>{const html=renderToStaticMarkup(createElement(ManualCompanion,{initialSection:"<script>"}));expect(html).toContain('Find a job aid');expect(html).not.toContain('<script>');});
});
