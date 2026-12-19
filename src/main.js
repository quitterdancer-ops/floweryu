import { initPosts } from './posts.js';
import songData from './songs.json';

const sidebar = document.querySelector('#sidebar');
const edgeTrigger = document.querySelector('#edge-trigger');
const menuToggle = document.querySelector('#menu-toggle');
const scrim = document.querySelector('#sidebar-scrim');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const homeView = document.querySelector('#home-view');
const nextView = document.querySelector('#next-view');
const songsView = document.querySelector('#songs-view');
const aboutView = document.querySelector('#about-view');
const optionView = document.querySelector('#option-view');
const songView = document.querySelector('#song-view');
const optionTitle = document.querySelector('#option-title');
const songLanguageTitle = document.querySelector('#song-language-title');
const songList = document.querySelector('#song-list');
const entryButton = document.querySelector('.sidebar-button');
const aboutEntryButton = document.querySelector('.sidebar-button--about');
const songsBackButton = document.querySelector('.sidebar-button--songs');
const entryTransition = document.querySelector('#entry-transition');
const entryCircle = document.querySelector('.entry-transition__circle');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const songPages = Object.fromEntries(
  Object.entries(songData).map(([language, page]) => [`#songs-${language}`, page]),
);

let isOpen = false;
let isPinned = false;
let isTransitioning = false;

function setSidebar(open, { pinned = false, returnFocus = false } = {}) {
  isOpen = open;
  isPinned = open && pinned;

  sidebar.classList.toggle('is-open', open);
  sidebar.setAttribute('aria-hidden', String(!open));
  sidebar.toggleAttribute('inert', !open);
  document.body.classList.toggle('sidebar-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? '关闭侧栏' : '打开侧栏');

  if (!open && returnFocus) {
    menuToggle.focus();
  }
}

function renderSongPage(page) {
  songLanguageTitle.textContent = page.title;
  songList.replaceChildren();

  if (page.songs.length === 0) {
    const emptyItem = document.createElement('li');
    emptyItem.className = 'song-list__empty';
    emptyItem.textContent = '这个分类还没有添加歌曲。';
    songList.append(emptyItem);
    return;
  }

  page.songs.forEach(({ title, artist, comment }) => {
    const item = document.createElement('li');
    item.className = 'song-entry';

    const heading = document.createElement('h2');
    heading.className = 'song-entry__title';
    heading.textContent = title;

    const artistName = document.createElement('span');
    artistName.className = 'song-entry__artist';
    artistName.textContent = ` — ${artist}`;
    heading.append(artistName);

    const commentText = document.createElement('p');
    commentText.className = 'song-entry__comment';
    commentText.textContent = comment;

    item.append(heading, commentText);
    songList.append(item);
  });
}

function renderView() {
  const hash = window.location.hash;
  const showNext = hash === '##';
  const showSongs = hash === '#songs';
  const showAbout = hash === '#about';
  const songPage = songPages[hash];
  const showSong = Boolean(songPage);
  const optionMatch = hash.match(/^#option-([1-4])$/);
  const showHome = !showNext && !showSongs && !showAbout && !showSong && !optionMatch;
  const optionNames = ['Game', 'Life', 'Bacheca', '选项四'];

  homeView.hidden = !showHome;
  nextView.hidden = !showNext;
  songsView.hidden = !showSongs;
  aboutView.hidden = !showAbout;
  optionView.hidden = !optionMatch;
  songView.hidden = !showSong;
  document.body.classList.toggle('is-secondary', showNext || showSongs);
  document.body.classList.toggle('is-option', Boolean(optionMatch) || showAbout || showSong);

  if (showNext) {
    document.title = 'Yomi Mizuki';
  } else if (showSongs) {
    document.title = 'songs｜Yomi Mizuki';
  } else if (showAbout) {
    document.title = 'About me｜Yomi Mizuki';
  } else if (showSong) {
    document.title = `${songPage.title}｜songs｜Yomi Mizuki`;
    renderSongPage(songPage);
  } else if (optionMatch) {
    document.title = `${optionNames[Number(optionMatch[1]) - 1]}｜Yomi Mizuki`;
    optionTitle.textContent = optionNames[Number(optionMatch[1]) - 1];
  } else {
    document.title = '个人主页';
  }

  aboutEntryButton.hidden = !showHome;
  songsBackButton.hidden = !showSong;
  entryButton.textContent = showHome ? 'Nel mio mondo' : 'Torna alla home';
  entryButton.setAttribute('href', showHome ? '##' : '#home');

  if (isOpen) {
    setSidebar(false);
  }
}

window.addEventListener('hashchange', renderView);
renderView();
initPosts();

edgeTrigger.addEventListener('pointerenter', () => {
  if (finePointer.matches && !isOpen) {
    setSidebar(true);
  }
});

edgeTrigger.addEventListener('pointerleave', () => {
  if (finePointer.matches && isOpen && !isPinned && !sidebar.matches(':hover')) {
    setSidebar(false);
  }
});

sidebar.addEventListener('pointerleave', () => {
  if (finePointer.matches && isOpen && !isPinned) {
    setSidebar(false);
  }
});

menuToggle.addEventListener('click', () => {
  setSidebar(!isOpen, { pinned: !isOpen });
});

scrim.addEventListener('click', () => {
  setSidebar(false, { returnFocus: true });
});

[nextView, songsView, aboutView, optionView, songView].forEach((view) => {
  view.addEventListener('click', (event) => {
    if (isOpen && !event.target.closest('a, button')) {
      setSidebar(false);
    }
  });
});

function runTransition(event, targetHash) {
  if (isTransitioning) {
    event.preventDefault();
    return;
  }

  event.preventDefault();

  if (reducedMotion.matches) {
    window.location.hash = targetHash;
    return;
  }

  const buttonRect = event.currentTarget.getBoundingClientRect();
  const originX = event.detail === 0 ? buttonRect.left + buttonRect.width / 2 : event.clientX;
  const originY = event.detail === 0 ? buttonRect.top + buttonRect.height / 2 : event.clientY;
  const radius = Math.max(
    Math.hypot(originX, originY),
    Math.hypot(window.innerWidth - originX, originY),
    Math.hypot(originX, window.innerHeight - originY),
    Math.hypot(window.innerWidth - originX, window.innerHeight - originY),
  );
  const diameter = radius * 2;

  isTransitioning = true;
  setSidebar(false);

  entryCircle.getAnimations().forEach((animation) => animation.cancel());
  entryTransition.className = 'entry-transition is-active';

  const geometry = {
    left: `${originX}px`,
    top: `${originY}px`,
    width: `${diameter}px`,
    height: `${diameter}px`,
  };
  entryCircle.animate(
    [
      { ...geometry, transform: 'translate(-50%, -50%) scale(0)' },
      { ...geometry, transform: 'translate(-50%, -50%) scale(1)' },
    ],
    {
      duration: 480,
      easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
      fill: 'forwards',
    },
  );

  window.setTimeout(() => {
    window.location.hash = targetHash;
  }, 500);

  window.setTimeout(() => {
    entryTransition.classList.add('is-revealing');
  }, 620);

  window.setTimeout(() => {
    entryTransition.className = 'entry-transition';
    entryCircle.getAnimations().forEach((animation) => animation.cancel());
    isTransitioning = false;
  }, 1280);
}

entryButton.addEventListener('click', (event) => {
  runTransition(event, entryButton.getAttribute('href'));
});

document.querySelectorAll('[data-transition-target]').forEach((button) => {
  button.addEventListener('click', (event) => {
    runTransition(event, button.getAttribute('href'));
  });
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) {
    setSidebar(false, { returnFocus: true });
  }
});
