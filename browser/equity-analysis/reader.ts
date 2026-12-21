(() => {
  'use strict';

  // Only the caller's fixed, published copy is narrated. Never inspect a
  // worksheet, note, selection, field value or the surrounding page text.
  const html = (s: unknown) => String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c as '&' | '<' | '>' | '"' | "'"]);
  // Owner, 2026-12-21: no narration in the community briefs or stories. Kelly reads only the e-learning trainings,
  // so these controls are never drawn here.
  window.kellyControls = (text, label = 'Read aloud', src = '') => {
    return '';
    return `<span class="kelly-reader row" role="group" aria-label="${html(label)}">
      <button type="button" class="flat" data-kelly-text="${html(text)}" data-kelly-src="${html(src || '')}">${html(label)}</button>
      <button type="button" class="flat" data-kelly-stop hidden>Stop</button>
      <small role="status" aria-atomic="true"></small>
    </span>`;
  };

  // Keep requests short while preserving names and sentence boundaries.
  function* parts(text: string) {
    let copy = text.replace(/\s+/g, ' ').trim();
    while (copy.length > 600) {
      const head = copy.slice(0, 601);
      const sentence = Math.max(...['. ', '? ', '! ', '.” ', '?” ', '!” '].map(s => head.lastIndexOf(s) + s.length - 1));
      let end = sentence >= 240 ? sentence : head.lastIndexOf(' ');
      if (end <= 0) end = /[\uD800-\uDBFF]/.test(copy[599]) ? 599 : 600;
      yield copy.slice(0, end);
      copy = copy.slice(end).trimStart();
    }
    if (copy) yield copy;
  }

  let current: Narration | null | undefined;
  function finish(job: Narration | null | undefined, message = '') {
    if (!job || current !== job) return;
    current = null;
    job.controller.abort();
    job.observer.disconnect();
    if (job.context) job.context.close().catch(() => {});
    job.button.textContent = job.label;
    if (document.activeElement === job.stop) job.button.focus({ preventScroll: true });
    job.stop.hidden = true;
    job.status.textContent = message;
  }
  window.stopKelly = () => finish(current);

  // A per-request inactivity timeout allows a slow first response. Cancelling
  // the reader also closes an in-progress stream immediately.
  async function* clips(job: Narration, text: string) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const touch = () => {
      clearTimeout(timer);
      timer = setTimeout(() => job.controller.abort(), 180000);
    };
    touch();
    try {
      const response = await fetch('/api/toolkit-voice', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({ text, voice: 'kelly' }),
        cache: 'no-store', redirect: 'error', signal: job.controller.signal
      });
      if (!response.ok || !response.headers.get('Content-Type')?.includes('text/event-stream') || !response.body) {
        throw Error('Kelly narration unavailable');
      }
      const reader = response.body.getReader(), decoder = new TextDecoder();
      let pending = '', count = 0;
      while (true) {
        touch();
        const { value, done } = await reader.read();
        clearTimeout(timer);
        pending += decoder.decode(value, { stream: !done });
        const lines = pending.split(/\r?\n/);
        pending = done ? '' : lines.pop()!;
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const event: { error?: unknown; audio?: string; verified?: unknown; sequence?: unknown; done?: unknown } = JSON.parse(line.slice(5));
          if (event.error) throw Error('Kelly narration failed');
          if (event.audio) {
            if (event.verified !== true || event.sequence !== count || !event.audio.startsWith('UklG')) {
              throw Error('Missing verification or out-of-order audio');
            }
            const bytes = Uint8Array.from(atob(event.audio), ch => ch.charCodeAt(0));
            if (String.fromCharCode(...bytes.subarray(8, 12)) !== 'WAVE') throw Error('Invalid clip');
            count++;
            yield bytes.buffer;
          }
          if (event.done && count) {
            reader.cancel().catch(() => {});
            return;
          }
        }
        if (done) throw Error('Incomplete narration');
      }
    } finally {
      clearTimeout(timer);
    }
  }

  async function* buffers(job: Narration) {
    const { kellyText, kellySrc } = job.button.dataset;
    if (kellySrc) {
      try {
        const url = new URL(kellySrc, location.href);
        if (url.origin !== location.origin || !url.pathname.endsWith('.mp3')) throw Error('Invalid recording');
        const response = await fetch(url, { signal: job.controller.signal, redirect: 'error' });
        if (!response.ok) throw Error('Missing recording');
        yield await job.context!.decodeAudioData(await response.arrayBuffer());
        return;
      } catch (error) {
        if (job.controller.signal.aborted) throw error;
        // If an approved MP3 is missing, only the same Kelly voice can replace it.
      }
    }
    for (const part of parts(kellyText!)) {
      for await (const bytes of clips(job, part)) {
        if (current !== job) return;
        yield await job.context!.decodeAudioData(bytes);
      }
    }
  }

  function failure(job: Narration) {
    finish(job, 'Kelly’s narration is unavailable. Try again or read the text here.');
  }

  function status(job: Narration) {
    if (current !== job) return;
    job.button.textContent = job.paused ? 'Resume narration' : 'Pause narration';
    const message = job.paused ? 'Paused' : job.playing ? 'Playing Kelly’s narration' : 'Loading Kelly’s narration…';
    if (job.status.textContent !== message) job.status.textContent = message;
  }

  async function start(button: HTMLButtonElement, group: HTMLElement) {
    window.stopKelly();
    if (typeof stopListening === 'function') stopListening();
    document.querySelector<HTMLAudioElement>('#recording')?.pause();
    const job: Narration = current = {
      button, label: button.textContent, status: group.querySelector<HTMLElement>('[role="status"]')!,
      stop: group.querySelector<HTMLButtonElement>('[data-kelly-stop]')!, controller: new AbortController(),
      observer: new MutationObserver(() => {
        if (!group.isConnected) finish(job);
      })
    };
    job.observer.observe(document.body, { childList: true, subtree: true });
    job.stop.hidden = false;
    status(job);
    try {
      // Web Audio plays the verified WAV bytes directly, without device speech
      // synthesis, third-party URLs, blob URLs or a weaker content policy.
      const context = job.context = new AudioContext();
      await context.resume();
      let when = 0;
      const queued = [];
      for await (const buffer of buffers(job)) {
        if (current !== job) return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        queued.push(new Promise<Event | void>(resolve => {
          source.onended = () => {
            source.disconnect();
            job.controller.signal.removeEventListener('abort', resolve);
            job.playing!--;
            status(job);
            resolve();
          };
          job.controller.signal.addEventListener('abort', resolve, { once: true });
        }));
        when = Math.max(context.currentTime, when);
        source.start(when);
        when += buffer.duration;
        job.playing = (job.playing || 0) + 1;
        status(job);
        // Buffer ahead by one clip. Pausing also limits network and memory usage.
        if (queued.length >= 2) await queued.shift();
        if (current !== job) return;
      }
      await Promise.all(queued);
      finish(job, 'Narration complete');
    } catch {
      failure(job);
    }
  }

  document.addEventListener('click', event => {
    const button = (event.target as Element).closest('button');
    if (!button) return;
    if (button.matches('#listen-case, #resume-audio, #retry-audio')) window.stopKelly();
    const group = button.closest<HTMLElement>('.kelly-reader');
    if (!group) return;
    const job = current;
    if (button.hasAttribute('data-kelly-stop')) {
      if (job?.stop === button) finish(job, 'Narration stopped');
    } else if (button.hasAttribute('data-kelly-text')) {
      if (job?.button !== button) {
        start(button, group);
      } else if (job.context) {
        job.paused = !job.paused;
        status(job);
        (job.paused ? job.context.suspend() : job.context.resume()).catch(() => failure(job));
      }
    }
  }, true);
  document.addEventListener('play', event => {
    if ((event.target as Element).id === 'recording') window.stopKelly();
  }, true);
  addEventListener('hashchange', window.stopKelly);
  addEventListener('pagehide', window.stopKelly);
})();
