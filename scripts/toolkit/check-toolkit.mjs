// With Playwright and Chromium installed, set TOOLKIT_URL to the served toolkit page.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const target = new URL(process.env.TOOLKIT_URL);
target.hash = 'home';
const browser = await chromium.launch({channel:"chrome"});
const issues = new Set();

async function check(width) {
  // Never read or change a staff member's saved workspace.
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const find = selector => page.locator(selector);
  page.on('pageerror', error => issues.add(error.message));
  page.on('console', message => {
    if (message.type() === 'error') issues.add(message.text());
  });
  page.on('response', response => {
    if (response.status() >= 400) issues.add(response.status() + ' ' + response.url());
  });
  const layout = async name => {
    assert.equal(await find('svg, audio[controls], [class*=icon]').count(), 0, name+' contains an icon');
    const overflow = await page.evaluate(async () => {
      await document.fonts.ready;
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    assert.ok(overflow <= 1, name + ' overflows by ' + overflow + 'px at ' + width + 'px');
    assert.equal(await find('#alert:visible').count(), 0, name + ' shows a toolkit error');
  };
  async function open(tab, destination) {
    await find('#' + tab + '-tab').click();
    await find(destination).waitFor();
    await layout(tab);
  }
  try {
    await page.goto(target.href, { waitUntil: 'domcontentloaded' });
    const band = find('.pac-hero');
    await band.waitFor();
    await layout('Home');
    assert.match(await page.title(), /Equity Analysis Toolkit/i);
    const bounds = await band.boundingBox();
    assert.ok(bounds && Math.abs(bounds.x) <= 2 && bounds.width >= width - 2, 'Expected a full-width hero');
    const photo = band.locator('.pac-photo img');
    await photo.waitFor();
    await photo.evaluate(img => img.decode());
    const photoBox = await photo.boundingBox();
    assert.ok(photoBox.width > width * .32 && photoBox.height > 100, 'Hero photograph has no usable size');
    const primary = band.locator('.primary').first();
    assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(0, 94, 165)');
    assert.ok(await primary.evaluate(el => parseFloat(getComputedStyle(el).borderRadius) >= 20), 'Expected a rounded primary action');

    if(width===1440){
      const site=await find('body').getAttribute('data-site');
      if(site!=='standalone') {
        const name=site==='dsd'?'One DSD':'One DHS';
        assert.equal(await find('.pac-brand b').innerText(),name);
        assert.ok(await find('a[href="/learn/equity-toolkit/resources"]').count() > 0);
        assert.match(await find('.pac-related').innerText(), new RegExp(name));
      }
    }
    await open('areas', '#matches');
    assert.match(await find('#matches').innerText(), /17 of 17/);
    await find('#pathlist a[href="#practice-delivery"]').click();
    await find('[data-level]').first().waitFor();
    await layout('Service delivery case');
    assert.match(await find('#listen-case').innerText(),/Kelly/);
    const recording=page.waitForResponse(r=>r.url().endsWith('/equity-analysis/media/cases/delivery.mp3'));
    await find('#listen-case').click();
    assert.ok((await recording).ok());
    await page.getByRole('button',{name:'Pause narration'}).click();
    await page.getByRole('button',{name:'Resume narration'}).click();
    await page.getByRole('button',{name:'Pause narration'}).waitFor();
    await open('home','#start');
    await find('a[href="#trace"]').first().click();
    await find('#listen-case').click();
    await page.getByRole('button',{name:'Pause narration'}).waitFor();
    await layout('Renewal story');

    await open('home', '#start');
    const decision = 'Practice only: revise the fictional library meeting schedule';
    const note = 'The fictional library team can change the starting time.';
    await find('#idea').fill(decision);
    await find('#start button').click();
    const field = find('textarea[data-field="scope"]');
    await field.fill(note);
    await layout('Review');
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await field.inputValue(), note);
    assert.equal(await find('#edit').inputValue(), decision);
    assert.equal(await find('.steps a').count(), 8);
    await open('reviews', '.reviewline');
    assert.match(await find('.reviewline').innerText(), /fictional library/);

    await open('course', '#outline');
    assert.equal(await find('#outline .lessonlink').count(), 14);
    await find('#outline a[href="#lesson-1"]').click();
    await find('#recording').waitFor({state:'attached'});
    await layout('Lesson');
    await page.waitForFunction(() => {
      const audio = document.querySelector('#recording');
      return audio && Number.isFinite(audio.duration) && audio.duration > 0;
    });
    assert.ok((await find('#transcript-text').innerText()).length > 100);
    await find('#resume-audio').click();
    await page.waitForFunction(()=>document.querySelector('#recording').currentTime>0);
    await find('#resume-audio').click();
    await find('#mark-done').click();
    await open('course', '#outline');
    assert.equal(await find('#outline progress').getAttribute('value'), '1');

    await open('briefs', '#tiles .tile:first-child');
    assert.equal(await find('#tiles .tile').count(), 42);
    await find('#filter').fill('Somali');
    const brief = find('#tiles .tile').first();
    assert.match(await brief.innerText(), /Somali/i);
    await brief.click();
    await find('.openphoto img').evaluate(img => img.decode());
    await layout('Cultural brief');
    assert.deepEqual([...issues], []);
    console.log('Passed at ' + width + 'px: hero, navigation, practice, local review recovery, audio, course progress and briefs.');
  } catch (error) {
    console.error(width, page.url(), [...issues]);
    throw error;
  } finally {
    await context.close();
  }
}

try {
  for (const width of [1440, 390, 320]) await check(width);
} finally {
  await browser.close();
}
