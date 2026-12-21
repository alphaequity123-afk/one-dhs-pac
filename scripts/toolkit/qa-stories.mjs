import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const target = new URL(process.env.TOOLKIT_URL || 'http://127.0.0.1:8090/');
target.hash = 'areas';
const hasRecordings = process.env.RECORDED === '1';
const live = process.env.LIVE_KELLY === '1';
const visuals = '/tmp/visuals';
mkdirSync(visuals, {recursive:true});
const browser = await chromium.launch({channel:'chrome'});

async function check(width) {
  const desktop = width === 1440;
  const context = await browser.newContext({viewport:{width,height:900}, reducedMotion:'reduce'});
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const find = s => page.locator(s);
  const errors = new Set();
  page.on('pageerror', e => errors.add(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.add(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.add(r.status()+' '+r.url()); });
  await page.addInitScript(() => {
    window.__deviceSpeech = 0;
    if (window.speechSynthesis) window.speechSynthesis.speak = () => { window.__deviceSpeech++; };
  });
  const goto = async hash => {
    await page.evaluate(h => new Promise(resolve => {
      if (location.hash === h) return resolve();
      addEventListener('hashchange', () => requestAnimationFrame(() => resolve()), {once:true});
      location.hash = h;
    }), hash);
  };
  const layout = async () => {
    const [extra, speech, warning] = await page.evaluate(async () => {
      await document.fonts.ready;
      const d = document.documentElement;
      return [d.scrollWidth-d.clientWidth,window.__deviceSpeech,document.querySelector('#alert:not([hidden])')?.textContent];
    });
    assert.ok(extra <= 1, 'Horizontal overflow of '+extra+' pixels at '+width+'px');
    assert.equal(speech, 0, 'Device speech was invoked');
    assert.ok(!warning, warning);
    assert.deepEqual([...errors], []);
  };
  const links = selector => find(selector).evaluateAll(elements => elements.map(a => a.hash));
  const reader = async selector => {
    const control = find(selector+' [data-kelly-text]').first();
    await control.waitFor({state:'attached'});
    assert.ok((await control.getAttribute('data-kelly-text'))?.trim(), 'Missing narration script at '+selector);
    return control;
  };
  async function play(control, wait) {
    const group = control.locator('xpath=ancestor::*[contains(@class,"kelly-reader")][1]');
    await control.click();
    const status = group.locator('[role=status]');
    await status.filter({hasText:/Playing Kelly|unavailable/i}).waitFor({timeout:wait});
    assert.match(await status.innerText(), /Playing Kelly/);
    await group.locator('[data-kelly-stop]').click();
    console.log('Verified playback at '+page.url());
  }
  try {
    const response = await page.goto(target.href,{waitUntil:'domcontentloaded'});
    assert.ok(response?.ok(), 'Toolkit did not load');
    await find('#pathlist .taskgroup a').first().waitFor();
    const cases = await links('#pathlist .taskgroup a[href^="#practice-"]');
    assert.equal(new Set(cases).size,17);
    await goto('#briefs');
    const stories = await links('#tiles a[href^="#brief/"]');
    assert.equal(new Set(stories).size,42);
    const recordings = new Set();
    for (const hash of stories) {
      await goto(hash);
      await find('#story-scene').waitFor();
      const photo = find('.story-photo img').first();
      await photo.waitFor();
      await photo.evaluate(async img => { await img.decode(); if (!img.naturalWidth) throw Error('Empty hero'); });
      const story = await reader('#story-scene');
      const src = await story.getAttribute('data-kelly-src');
      if (!hasRecordings) {
        const script=await story.getAttribute('data-kelly-text');
        assert.ok(script.length>300 && script.length<=600);
        recordings.add(script);
      } else {
      assert.ok(src, 'Missing story recording');
      const audioURL = new URL(src,page.url());
      assert.equal(audioURL.origin, new URL(page.url()).origin);
      assert.match(audioURL.pathname,/\.mp3$/);
      recordings.add(audioURL.pathname);
      if (desktop) {
        const duration = await page.evaluate(async source => {
          const res = await fetch(source);
          if (!res.ok) throw Error('Missing '+source);
          window.__decoder ||= new OfflineAudioContext(1,1,24000);
          return (await window.__decoder.decodeAudioData(await res.arrayBuffer())).duration;
        }, src);
        assert.ok(duration>2,'Short audio '+src);
      }
      }
      assert.ok(await find('#view a[href="#areas"]').count());
      assert.ok((await links('#view a[href^="#practice-"]')).some(h=>cases.includes(h)), 'Missing matching work area');
      assert.ok((await find('#chapters').textContent()).trim().length>20);
      await layout();
      if (hash === '#brief/african-american') {
        const copy = await find('#story-scene').innerText();
        assert.match(copy,/Denise/);
        assert.match(copy,/\bJo\b/);
        await page.evaluate(() => scrollTo(0,0));
        await page.screenshot({path:visuals+'/denise-'+width+'.png',fullPage:true,clip:{x:0,y:0,width,height:desktop?1950:2450},animations:'disabled'});
        if (hasRecordings || (desktop && live)) await play(story, 180000);
        if (desktop && live) await play(await reader('#story-choice'),180000);
      }
      const questions = find('#story-choice [data-feedback]');
      assert.ok(await questions.count() >= 2,'Missing decision options');
      const before = await questions.allTextContents();
      await questions.first().click();
      const feedback = find('#story-choice .feedback:visible').first();
      await feedback.waitFor();
      assert.ok((await feedback.innerText()).trim().length > 5);
      await find('#story-choice [data-next-turn]').first().click();
      await questions.first().waitFor();
      assert.notDeepEqual(await questions.allTextContents(),before,'Decision did not advance');
      await layout();
    }
    assert.equal(recordings.size,42);
    console.log(width+'px complete: 42 stories, photos, decisions, feedback, reading links and '+(hasRecordings?(desktop?'recordings decoded':'recordings referenced'):'unique read-aloud scripts'));
    for (const hash of cases) {
      await goto(hash);
      assert.equal(await find('[data-level]').count(),3);
      for (const i of [0,1,2]) {
        const level = find('[data-level="'+i+'"]');
        await level.click();
        assert.equal(await level.getAttribute('aria-pressed'),'true');
        await reader('#view');
        await layout();
      }
    }
    for(let i=1;i<=14;i++) {
      await goto('#lesson-'+i);
      await find('#recording').waitFor({state:'attached'});
      await reader('#view');
      await layout();
    }
    console.log(width+'px complete: 17 cases at three levels and 14 lessons with Kelly read-aloud controls.');
  } catch (e) {
    console.error(width,page.url(),[...errors]);
    await page.screenshot({path:visuals+'/failure-'+width+'.png'}).catch(()=>{});
    throw e;
  } finally { await context.close(); }
}
try { for(const width of [1440,320]) await check(width); } finally { await browser.close(); }
