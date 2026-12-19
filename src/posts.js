import postData from './posts.json';

const validPages = new Set(['about', 'option-1', 'option-2', 'option-3', 'option-4']);
const allPosts = postData.filter((post) => (
  post
  && typeof post.id === 'string'
  && validPages.has(post.page)
  && typeof post.text === 'string'
  && Number.isFinite(post.createdAt)
));

const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function createPostElement(post) {
  const article = document.createElement('article');
  article.className = 'post';
  article.dataset.postId = post.id;

  const time = document.createElement('time');
  const date = new Date(post.createdAt);
  time.className = 'post__time';
  time.id = `post-time-${post.id}`;
  time.dateTime = date.toISOString();
  time.textContent = dateFormatter.format(date);

  const row = document.createElement('div');
  row.className = 'post__row';

  const avatar = document.createElement('img');
  avatar.className = 'post__avatar';
  avatar.src = `${import.meta.env.BASE_URL}images/avatar.jpg`;
  avatar.alt = '';
  avatar.width = 48;
  avatar.height = 48;

  const content = document.createElement('div');
  content.className = 'post__content';

  const author = document.createElement('p');
  author.className = 'post__author';
  author.textContent = 'Yomi Mizuki';

  const bubble = document.createElement('div');
  bubble.className = 'post__bubble';
  bubble.tabIndex = 0;
  bubble.setAttribute('aria-describedby', time.id);
  bubble.textContent = post.text;

  content.append(author, bubble);
  row.append(avatar, content);
  article.append(time, row);
  return article;
}

function createBoard({ feedId, emptyId, getPage }) {
  const feed = document.querySelector(`#${feedId}`);
  const emptyState = document.querySelector(`#${emptyId}`);

  function load() {
    const posts = allPosts
      .filter((post) => post.page === getPage())
      .sort((a, b) => a.createdAt - b.createdAt);

    if (posts.length === 0) {
      emptyState.textContent = '还没有内容。';
      feed.replaceChildren(emptyState);
      return;
    }

    const fragment = document.createDocumentFragment();
    posts.forEach((post) => fragment.append(createPostElement(post)));
    feed.replaceChildren(fragment);
  }

  return { load };
}

function getOptionPage() {
  return window.location.hash.match(/^#option-([1-4])$/)?.[0].slice(1) || 'option-1';
}

export function initPosts() {
  const aboutBoard = createBoard({
    feedId: 'post-feed',
    emptyId: 'post-feed-empty',
    getPage: () => 'about',
  });
  const optionBoard = createBoard({
    feedId: 'option-feed',
    emptyId: 'option-feed-empty',
    getPage: getOptionPage,
  });

  aboutBoard.load();
  optionBoard.load();

  window.addEventListener('hashchange', () => {
    if (!window.location.hash.match(/^#option-[1-4]$/)) return;
    optionBoard.load();
  });
}
