'use strict';
// The standalone and both application routes use a single, local set of screens.
const pacApp = { dsd: 'One DSD', dhs: 'One DHS' }[document.body.dataset.site];
const pacIcons = {
  work: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12q9 4 18 0M12 12v4"/></svg>'
};
function pacBanner(photo, label, heading, description, actions) {
  return `<section class="pac-hero" aria-labelledby="pac-title">
    <div class="pac-width pac-columns">
      <div class="pac-intro">
        <div class="eyebrow">${label}</div>
        <h1 id="pac-title">${heading}</h1>
        <p>${description}</p>
        <div class="row">${actions}</div>
      </div>
      <div class="pac-photo">
        <img src="/equity-analysis/${photo}-1776.avif" alt="" fetchpriority="high" width="1776" height="1184">
      </div>
    </div>
  </section>`;
}
const resourcePage = '/learn/equity-toolkit/resources';
function pacRelated() {
  if (!pacApp) return '';
  const decision = pacApp === 'One DSD'
    ? '<a href="/equity-review/toolkit">Analyze a decision with your evidence</a>'
    : '<a href="/practice/analysis-toolkit">Compare policy, program and data tools</a>';
  return `<section class="pac-related"><h2>More from ${pacApp}</h2>
    <div class="row">${decision}
      <a href="/learn/equity-toolkit/practice#worked-example">Follow a service notice revision</a>
      <a href="${resourcePage}">Guides, podcast and downloads</a>
    </div></section>`;
}
function pacLegacySection(hash) {
  if (!pacApp || !['#analysis-in-practice', '#supporting-tools', '#toolkit-podcast', '#toolkit-context', '#toolkit-downloads'].includes(hash)) return false;
  location.replace(resourcePage + hash);
  return true;
}
document.addEventListener('click', event => {
  const button = event.target.closest('button[data-focus]');
  if (!button) return;
  const field = document.getElementById(button.dataset.focus);
  field?.focus({preventScroll: true});
  field?.scrollIntoView({block:'center'});
});
