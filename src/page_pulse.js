(function () {
  var path = location.pathname;
  if (document.getElementById('pac-pulse')) return;
  var main = document.querySelector('main');
  if (!main) return;
  var remembered = 'pac-pulse:' + path;
  try { if (localStorage.getItem(remembered)) return; } catch (e) {}
  var box = document.createElement('section');
  box.id = 'pac-pulse';
  box.className = 'pac-pulse';
  box.setAttribute('aria-labelledby', 'pac-pulse-title');
  var answers = [['very', 'Very useful'], ['somewhat', 'Somewhat useful'], ['not_yet', 'Not useful yet']];
  var html = '<h2 id="pac-pulse-title">How useful was this for your work?</h2>' +
    '<p class="pac-pulse-note">Optional. Only your answer and this page’s address are counted, never who you are.</p>' +
    '<div class="pac-pulse-choices">';
  for (var i = 0; i < answers.length; i++) {
    html += '<button type="button" class="btn btn--light" data-answer="' + answers[i][0] + '">' + answers[i][1] + '</button>';
  }
  html += '</div><p class="pac-pulse-status" role="status" aria-live="polite"></p>';
  box.innerHTML = html;
  main.appendChild(box);
  var status = box.querySelector('.pac-pulse-status');
  var buttons = box.querySelectorAll('button[data-answer]');
  function enable(on) { for (var j = 0; j < buttons.length; j++) buttons[j].disabled = !on; }
  box.addEventListener('click', function (event) {
    var button = event.target.closest ? event.target.closest('button[data-answer]') : null;
    if (!button || button.disabled) return;
    enable(false);
    status.textContent = 'Sending your answer…';
    fetch('/api/quality/pulse', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ target: path, answer: button.getAttribute('data-answer') })
    }).then(function (reply) {
      if (!reply.ok) throw new Error('not saved');
      try { localStorage.setItem(remembered, '1'); } catch (e) {}
      box.querySelector('.pac-pulse-choices').hidden = true;
      status.textContent = 'Thank you. Your answer helps improve this page.';
    }).catch(function () {
      enable(true);
      status.textContent = 'Your answer could not be sent just now. You can try again later.';
    });
  });
})();
