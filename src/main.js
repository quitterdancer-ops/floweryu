import { initPosts } from './posts.js';

const sidebar = document.querySelector('#sidebar');
const edgeTrigger = document.querySelector('#edge-trigger');
const menuToggle = document.querySelector('#menu-toggle');
const scrim = document.querySelector('#sidebar-scrim');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const homeView = document.querySelector('#home-view');
const nextView = document.querySelector('#next-view');
const aboutView = document.querySelector('#about-view');
const optionView = document.querySelector('#option-view');
const optionTitle = document.querySelector('#option-title');
const entryButton = document.querySelector('.sidebar-button');
const entryTransition = document.querySelector('#entry-transition');
const entryCircle = document.querySelector('.entry-transition__circle');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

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

function renderView() {
  const hash = window.location.hash;
  const showNext = hash === '##';
  const showAbout = hash === '#about';
  const optionMatch = hash.match(/^#option-([1-5])$/);
  const showHome = !showNext && !showAbout && !optionMatch;
  const optionNames = ['Game', 'Life', 'Bacheca', '选项四', '选项五'];

  homeView.hidden = !showHome;
  nextView.hidden = !showNext;
  aboutView.hidden = !showAbout;
  optionView.hidden = !optionMatch;
  document.body.classList.toggle('is-secondary', showNext);
  document.body.classList.toggle('is-option', Boolean(optionMatch) || showAbout);
  document.title = showNext
    ? 'Yomi Mizuki'
    : showAbout
      ? 'About me｜Yomi Mizuki'
      : optionMatch
        ? `${optionNames[Number(optionMatch[1]) - 1]}｜Yomi Mizuki`
        : '个人主页';
  entryButton.textContent = showHome ? 'Nel mio mondo' : '返回主页';
  entryButton.setAttribute('href', showHome ? '##' : '#home');

  if (optionMatch) {
    optionTitle.textContent = optionNames[Number(optionMatch[1]) - 1];
  }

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

[nextView, aboutView, optionView].forEach((view) => {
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

  entryCircle.style.left = `${originX}px`;
  entryCircle.style.top = `${originY}px`;
  entryCircle.style.width = `${diameter}px`;
  entryCircle.style.height = `${diameter}px`;
  entryTransition.className = 'entry-transition is-active';

  void entryCircle.offsetWidth;
  requestAnimationFrame(() => {
    entryTransition.classList.add('is-expanding');
  });

  window.setTimeout(() => {
    window.location.hash = targetHash;
  }, 500);

  window.setTimeout(() => {
    entryTransition.classList.add('is-revealing');
  }, 620);

  window.setTimeout(() => {
    entryTransition.className = 'entry-transition';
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
