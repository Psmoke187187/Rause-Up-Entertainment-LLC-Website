(function () {
  'use strict';

  const players = [...document.querySelectorAll('.portal-sample audio')];
  players.forEach(player => player.addEventListener('play', () => {
    players.forEach(other => { if (other !== player) other.pause(); });
  }));

  const player = document.getElementById('homePackPlayer');
  const choices = document.querySelector('[data-home-samples]');
  const title = document.getElementById('homeSampleTitle');
  const status = document.getElementById('homePreviewStatus');
  if (!player || !choices || !title || !status) return;

  choices.hidden = false;
  choices.addEventListener('click', event => {
    const button = event.target.closest('button[data-sample-src]');
    if (!button) return;
    choices.querySelectorAll('button').forEach(choice => {
      choice.setAttribute('aria-pressed', String(choice === button));
    });
    title.textContent = button.dataset.sampleTitle;
    status.hidden = true;
    player.src = button.dataset.sampleSrc;
    player.play().catch(error => {
      if (error.name === 'AbortError' || button.getAttribute('aria-pressed') !== 'true') return;
      status.textContent = 'Press play to hear the sample, or explore the full sound pack library.';
      status.hidden = false;
    });
  });

  player.addEventListener('error', () => {
    status.textContent = 'This preview could not load. Open Sound Packs to explore more sounds.';
    status.hidden = false;
  });
})();
