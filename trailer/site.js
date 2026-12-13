const $ = selector => document.querySelector(selector);
const menu = $('#menu');
const nav = $('#nav');
const cinema = $('#cinema');
const video = $('video');
const music = $('#music');
const theme = $('audio');
const viewer = $('#lightbox');
const shots = [...document.querySelectorAll('.gallery a')];

function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
}
menu.addEventListener('click', event => {
  setMenu(!nav.classList.contains('open'));
  if (!event.detail && nav.classList.contains('open')) nav.querySelector('a').focus();
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
});

// Audio stays off until requested. Resume it only if it was playing before the film.
let themeRequested = false;
theme.volume = 0.5;
function updateTheme() {
  const playing = !theme.paused;
  music.setAttribute('aria-pressed', playing);
  $('#music-state').textContent = playing ? 'Music on' : 'Music off';
}
theme.addEventListener('play', updateTheme);
theme.addEventListener('pause', updateTheme);
function syncTheme() {
  if (themeRequested && !cinema.open && !document.hidden) {
    theme.play().catch(() => {
      if (!cinema.open && !document.hidden) {
        themeRequested = false;
        updateTheme();
      }
    });
  } else theme.pause();
}
music.addEventListener('click', () => {
  themeRequested = !themeRequested;
  syncTheme();
});
document.addEventListener('visibilitychange', syncTheme);
window.addEventListener('pagehide', () => {
  video.pause();
  theme.pause();
});
window.addEventListener('pageshow', syncTheme);

function standardClick(event) {
  return !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
const source = video.querySelector('source');
const track = video.querySelector('track');
const download = $('#cinema [download]');
const trailer = {
  title: $('#cinema-title').textContent, time: $('#cinema .bottom span').textContent,
  poster: video.poster, captions: track.src, file: download.download
};
const security = {
  title: 'Meet the enemies', time: 'Security / 00:22',
  poster: 'charging.webp?v=050', captions: 'security.vtt?v=050', file: 'GhostVolt-Meet-the-Enemies.mp4'
};
function selectFilm(link) {
  if (source.src === link.href) return;
  const film = link.dataset.watch === 'security' ? security : trailer;
  $('#cinema-title').textContent = film.title;
  $('#cinema .bottom span').textContent = film.time;
  video.setAttribute('aria-label', 'Ghost Volt ' + film.title);
  download.href = source.src = link.href;
  download.download = film.file;
  video.poster = film.poster;
  track.src = film.captions;
  video.load();
}
document.querySelectorAll('[data-watch]').forEach(link => {
  link.addEventListener('click', event => {
    if (!standardClick(event) || !cinema.showModal) return;
    event.preventDefault();
    if (nav.classList.contains('open')) menu.focus();
    selectFilm(link);
    cinema.showModal();
    syncTheme();
    video.play().catch(() => {
      // The native controls still allow manual playback if autoplay is blocked.
      if (cinema.open) video.focus();
    });
  });
});
cinema.addEventListener('close', () => {
  video.pause();
  video.currentTime = 0;
  syncTheme();
});

let index = 0;
function displayShot(i) {
  index = (i + shots.length) % shots.length;
  const item = shots[index];
  const image = viewer.querySelector('img');
  image.src = item.href;
  image.alt = item.querySelector('img').alt;
  viewer.querySelector('h2').replaceChildren(item.querySelector('span').cloneNode(true));
  $('#count').textContent = String(index + 1).padStart(2, '0') + ' / ' + String(shots.length).padStart(2, '0');
}
shots.forEach((shot, i) => shot.addEventListener('click', event => {
  if (!standardClick(event) || !viewer.showModal) return;
  event.preventDefault();
  displayShot(i);
  viewer.showModal();
}));
$('#prev').addEventListener('click', () => displayShot(index - 1));
$('#next').addEventListener('click', () => displayShot(index + 1));
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') displayShot(index - 1);
  if (event.key === 'ArrowRight') displayShot(index + 1);
});
let startX;
viewer.addEventListener('touchstart', event => {
  startX = event.touches.length === 1 ? event.touches[0].clientX : null;
}, {passive:true});
viewer.addEventListener('touchend', event => {
  if (startX == null || event.touches.length) return;
  const shift = startX - event.changedTouches[0].clientX;
  if (Math.abs(shift) > 55) displayShot(index + Math.sign(shift));
  startX = null;
}, {passive:true});
