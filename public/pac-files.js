(() => {
  const main = document.querySelector('main');
  if (!main || window.top !== window || location.protocol === 'file:' ||
      document.querySelector('[data-pac-files]')) return;

  const formats = [['docx', 'Word'], ['xlsx', 'Excel'], ['pptx', 'PowerPoint'], ['pdf', 'PDF']];
  // A resource link can carry its published selection, never the visitor's search, answers or notes.
  function resourceURL(href) {
    const url = new URL(href, location.href);
    if (url.origin !== location.origin || /^\/(?:$|ask|manage|owner|login|admin|api|account|private|personal-settings|journal|settings|auth|logout|profile|consultant)(?:\/|$)/i.test(url.pathname)) return;
    const target = new URL(url.pathname, location.origin);
    if (target.origin !== location.origin) return;
    for (const [key, value] of url.searchParams) {
      if (['course','lesson','case','program','source','full','view','version','id','area','topic','collection','section','family','chapter','step','item'].includes(key) && /^[a-z0-9_-]{1,120}$/i.test(value)) target.searchParams.set(key,value);
    }
    if (/^#brief\/[a-z0-9-]+$/i.test(url.hash)) return new URL('/minnesota-communities/' + url.hash.slice(7), location.origin);
    if (/^#[a-z0-9_-]{1,120}$/i.test(url.hash)) target.hash = url.hash;
    return target;
  }

  // One small control per resource. Use the browser's top layer so cards cannot clip the menu.
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/resource-action.css';
  if (!document.querySelector('link[href^="/resource-action.css"]')) document.head.append(css);
  let fileNumber = 0;
  function files(href, title) {
    const target = resourceURL(href);
    if (!target) return null;
    const path = target.pathname + target.search + target.hash;
    const slug = /^\/r\/([a-z0-9_-]+)$/i.exec(target.pathname)?.[1];
    const base = slug ? '/api/downloads/r/' + slug + '?format=' : '/api/downloads/page?path=' + encodeURIComponent(path) + '&format=';
    const box = document.createElement('div');
    box.dataset.pacFiles = '';
    box.className = 'downloads no-print pac-file-actions';
    const menu = document.createElement('div');
    menu.id = 'file-actions-' + (++fileNumber);
    menu.className = 'pac-file-menu';
    menu.popover = 'auto';
    menu.setAttribute('role','group');
    menu.setAttribute('aria-label', 'File options for ' + title);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pac-file-trigger';
    button.title = 'Share';
    button.setAttribute('aria-label','Share ' + title);
    button.setAttribute('popovertarget', menu.id);
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 9l-8-6v4C6 7 3 11 3 19c2.6-4.2 5.5-6 10-6v4z"/></svg>';
    box.append(button,menu);
    const place = () => {
      const r = button.getBoundingClientRect();
      const x = Math.max(12, Math.min(innerWidth - menu.offsetWidth - 12, r.right - menu.offsetWidth));
      const y = r.bottom + 6 + menu.offsetHeight <= innerHeight - 12 ? r.bottom + 6 : Math.max(12, r.top - menu.offsetHeight - 6);
      menu.style.setProperty('--file-x', x + 'px');
      menu.style.setProperty('--file-y', y + 'px');
    };
    menu.addEventListener('toggle', () => {
      if (!menu.matches(':popover-open')) {
        window.removeEventListener('resize',place);
        window.removeEventListener('scroll',place,true);
        return;
      }
      if (!menu.childElementCount) {
        for (const [type,name] of formats) {
          const link = document.createElement('a');
          link.textContent = name;
          const ext = document.createElement('small');
          ext.textContent = '.' + type;
          ext.setAttribute('aria-hidden','true');
          link.append(ext);
          link.href = base + type;
          link.download = '';
          link.setAttribute('aria-label','Download ' + title + ' as ' + name);
          link.addEventListener('click', () => menu.hidePopover());
          menu.append(link);
        }
        const status = document.createElement('span');
        status.setAttribute('role','status');
        const copy = document.createElement('button');
        copy.className = 'pac-file-copy';
        copy.type = 'button';
        copy.textContent = 'Copy link';
        copy.onclick = async () => {
          try { await navigator.clipboard.writeText(target.href); status.textContent = 'Link copied.'; }
          catch { status.textContent = target.href; }
          place();
        };
        menu.prepend(copy);menu.append(status);
      }
      menu.querySelector('[role=status]').textContent = '';
      place();
      window.addEventListener('resize',place);
      window.addEventListener('scroll',place,true);
    });
    return box;
  }


  if (document.body.hasAttribute('data-view') || main.closest('.mn-grid') || main.querySelector('.tiles .tile')) {
    // The sidebar and main are the only grid children. Each menu lives with its own item.
    for (const link of main.querySelectorAll('.tile-body > h3 > a[href], #entries li[data-key] > a[href], .rows li > a[href^="/r/"]')) {
      const parent = link.closest('article.tile, li');
      if (!parent || parent.querySelector('[data-pac-files]')) continue;
      const box = files(link.href, (link.querySelector('strong') || link).textContent.trim());
      if (box) parent.append(box);
    }
    return;
  }

  // The standalone players replace their main content as the learner moves between steps.
  // Keep the current lesson's actions below the player and rebuild them on navigation.
  const cards = document.querySelector('#course #cards');
  if (cards) {
    const attach = () => {
      for (const link of cards.querySelectorAll(':scope > a.card[href]')) {
        const box = files(link.href,link.querySelector('h2').textContent);
        if (!box) continue;
        const item = document.createElement('div');
        item.className = 'pac-card-item';
        link.replaceWith(item);
        item.append(link, box);
      }
    };
    attach();
    new MutationObserver(attach).observe(cards,{childList:true});
    return;
  }

  // The slide player updates its lesson address with replaceState, without a hashchange event.
  const controls = document.querySelector('footer #controls .actions');
  const stage = main.querySelector('#stage');
  if (controls && stage) {
    let last, active;
    const follow = () => {
      if (last === location.href) return;
      last = location.href;
      active?.querySelector(':popover-open')?.hidePopover();
      active?.remove();
      const course = document.title.split(' · ')[0];
      const chapter = /^#lesson-([0-9]+)$/.exec(location.hash)?.[1];
      active = files(last, course + (chapter ? ', chapter ' + chapter : ''));
      if (active) controls.append(active);
    };
    follow();
    new MutationObserver(follow).observe(stage, {childList:true});
    window.addEventListener('hashchange', follow);
    return;
  }

  if (!location.hash.startsWith('#brief/') && !new URLSearchParams(location.search).has('course') && !main.matches('[data-lesson]')) return;
  let current;
  function render() {
    current?.querySelector(':popover-open')?.hidePopover();
    current?.remove();
    if (location.hash === '#briefs') return;
    current = files(location.href, main.querySelector('h1')?.textContent || document.title);
    if (current) {
      main.prepend(current);
    }
  }
  render();
  window.addEventListener('hashchange', render);
})();
