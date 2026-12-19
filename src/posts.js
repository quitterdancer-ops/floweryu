import adminConfig from './admin.json';

const POSTS_STORAGE_KEY = 'floweryu-local-posts-v1';
const ADMIN_SESSION_KEY = 'floweryu-local-admin-v1';

const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function readAllPosts() {
  try {
    const stored = JSON.parse(localStorage.getItem(POSTS_STORAGE_KEY) || '[]');
    if (!Array.isArray(stored)) return [];
    return stored.filter((post) => (
      post
      && typeof post.id === 'string'
      && typeof post.text === 'string'
      && typeof post.page === 'string'
      && Number.isFinite(post.createdAt)
    ));
  } catch {
    return [];
  }
}

function writeAllPosts(posts) {
  localStorage.setItem(POSTS_STORAGE_KEY, JSON.stringify(posts));
}

function createActionButton(action, id, text) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.action = action;
  button.dataset.id = id;
  button.textContent = text;
  return button;
}

function createPostElement(post, isAdmin) {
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

  if (isAdmin) {
    const actions = document.createElement('div');
    actions.className = 'post__actions';
    actions.append(
      createActionButton('edit', post.id, '编辑'),
      createActionButton('delete', post.id, '删除'),
    );
    content.append(actions);
  }

  row.append(avatar, content);
  article.append(time, row);
  return article;
}

function createBoard({
  formId,
  feedId,
  emptyId,
  inputId,
  feedbackId,
  submitId,
  cancelId,
  getPage,
  createLabel,
}) {
  const form = document.querySelector(`#${formId}`);
  const feed = document.querySelector(`#${feedId}`);
  const emptyState = document.querySelector(`#${emptyId}`);
  const textarea = document.querySelector(`#${inputId}`);
  const feedback = document.querySelector(`#${feedbackId}`);
  const submitButton = document.querySelector(`#${submitId}`);
  const cancelEditButton = document.querySelector(`#${cancelId}`);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let posts = [];
  let isAdmin = false;
  let editingId = null;

  function showEmpty(message) {
    emptyState.textContent = message;
    feed.replaceChildren(emptyState);
  }

  function renderPosts() {
    if (posts.length === 0) {
      showEmpty(isAdmin ? '还没有内容，写下第一条吧。' : '还没有内容。');
      return;
    }

    const fragment = document.createDocumentFragment();
    posts.forEach((post) => fragment.append(createPostElement(post, isAdmin)));
    feed.replaceChildren(fragment);
  }

  function resetComposer() {
    editingId = null;
    textarea.value = '';
    textarea.removeAttribute('aria-invalid');
    submitButton.textContent = createLabel;
    cancelEditButton.hidden = true;
  }

  function applySession(nextIsAdmin) {
    const changed = isAdmin !== nextIsAdmin;
    isAdmin = nextIsAdmin;
    form.hidden = !isAdmin;
    if (changed) resetComposer();
    renderPosts();
  }

  function load() {
    const page = getPage();
    posts = readAllPosts()
      .filter((post) => post.page === page)
      .sort((a, b) => a.createdAt - b.createdAt);
    renderPosts();
  }

  function persist(nextPosts) {
    const page = getPage();
    const otherPosts = readAllPosts().filter((post) => post.page !== page);
    writeAllPosts([...otherPosts, ...nextPosts]);
    posts = nextPosts;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!isAdmin) return;
    const text = textarea.value.trim();

    if (!text) {
      textarea.setAttribute('aria-invalid', 'true');
      feedback.textContent = '先写一点内容再发布。';
      textarea.focus();
      return;
    }

    const wasEditing = Boolean(editingId);
    const nextPosts = wasEditing
      ? posts.map((post) => post.id === editingId ? { ...post, text } : post)
      : [...posts, {
        id: crypto.randomUUID(),
        text,
        page: getPage(),
        createdAt: Date.now(),
      }];

    try {
      persist(nextPosts);
    } catch {
      feedback.textContent = '保存失败，请检查浏览器是否允许本地存储。';
      return;
    }

    feedback.textContent = wasEditing ? '修改已保存。' : '内容已保存在当前浏览器。';
    resetComposer();
    renderPosts();
    requestAnimationFrame(() => {
      feed.scrollTo({
        top: feed.scrollHeight,
        behavior: reducedMotion.matches ? 'auto' : 'smooth',
      });
    });
  });

  cancelEditButton.addEventListener('click', () => {
    resetComposer();
    feedback.textContent = '';
  });

  feed.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button || !isAdmin) return;
    const { action, id } = button.dataset;
    const post = posts.find((item) => item.id === id);
    if (!post) return;

    if (action === 'edit') {
      editingId = id;
      textarea.value = post.text;
      submitButton.textContent = '保存修改';
      cancelEditButton.hidden = false;
      feedback.textContent = '';
      textarea.focus();
      return;
    }

    if (action === 'delete') {
      if (!window.confirm('确定删除这条内容吗？此操作无法撤销。')) return;
      try {
        persist(posts.filter((item) => item.id !== id));
      } catch {
        feedback.textContent = '删除失败，请检查浏览器是否允许本地存储。';
        return;
      }
      if (editingId === id) resetComposer();
      feedback.textContent = '内容已删除。';
      renderPosts();
    }
  });

  textarea.addEventListener('input', () => {
    textarea.removeAttribute('aria-invalid');
    feedback.textContent = '';
  });

  textarea.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  function reset() {
    posts = [];
    feedback.textContent = '';
    resetComposer();
  }

  return { applySession, load, reset };
}

function getOptionPage() {
  return window.location.hash.match(/^#option-([1-5])$/)?.[0].slice(1) || 'option-1';
}

export function initPosts() {
  const aboutBoard = createBoard({
    formId: 'post-form',
    feedId: 'post-feed',
    emptyId: 'post-feed-empty',
    inputId: 'post-content',
    feedbackId: 'post-feedback',
    submitId: 'post-submit',
    cancelId: 'cancel-edit',
    getPage: () => 'about',
    createLabel: '发布动态',
  });
  const optionBoard = createBoard({
    formId: 'option-form',
    feedId: 'option-feed',
    emptyId: 'option-feed-empty',
    inputId: 'option-content',
    feedbackId: 'option-feedback',
    submitId: 'option-submit',
    cancelId: 'option-cancel-edit',
    getPage: getOptionPage,
    createLabel: '发布内容',
  });
  const aboutAvatar = document.querySelector('#about-avatar');
  const logoutButton = document.querySelector('#logout-button');
  const authDialog = document.querySelector('#auth-dialog');
  const authDialogClose = document.querySelector('#auth-dialog-close');
  const loginForm = document.querySelector('#login-form');
  const loginFeedback = document.querySelector('#login-feedback');
  const passwordInput = document.querySelector('#admin-password');
  let isAdmin = false;
  let lastRightClickAt = 0;

  try {
    isAdmin = sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  } catch {
    isAdmin = false;
  }

  function applySession(nextIsAdmin) {
    isAdmin = nextIsAdmin;
    logoutButton.hidden = !isAdmin;
    if (isAdmin) passwordInput.value = '';
    aboutBoard.applySession(isAdmin);
    optionBoard.applySession(isAdmin);
  }

  function openLogin() {
    if (window.location.hash !== '#about' || isAdmin) return;
    loginFeedback.textContent = '';
    passwordInput.value = '';
    passwordInput.disabled = false;
    authDialog.showModal();
    requestAnimationFrame(() => passwordInput.focus());
  }

  aboutAvatar.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    const now = Date.now();
    if (now - lastRightClickAt <= 450) {
      lastRightClickAt = 0;
      openLogin();
      return;
    }
    lastRightClickAt = now;
  });

  aboutAvatar.addEventListener('keydown', (event) => {
    if (event.ctrlKey && event.key === 'Enter') {
      event.preventDefault();
      openLogin();
    }
  });

  authDialogClose.addEventListener('click', () => authDialog.close());
  authDialog.addEventListener('click', (event) => {
    if (event.target !== authDialog) return;
    const rect = authDialog.getBoundingClientRect();
    const outside = event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom;
    if (outside) authDialog.close();
  });

  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const password = passwordInput.value;
    if (!password) {
      loginFeedback.textContent = '请输入密码。';
      passwordInput.focus();
      return;
    }

    if (password !== adminConfig.password) {
      loginFeedback.textContent = '密码不正确，请再试一次。';
      passwordInput.select();
      return;
    }

    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    } catch {
      // The current tab can still use admin mode when session storage is unavailable.
    }
    loginFeedback.textContent = '';
    applySession(true);
    authDialog.close();
    document.querySelector('#post-feedback').textContent = '已进入本地管理者模式。';
  });

  logoutButton.addEventListener('click', () => {
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // The in-memory login state is still cleared below.
    }
    applySession(false);
    document.querySelector('#post-feedback').textContent = '已退出管理者模式。';
  });

  window.addEventListener('hashchange', () => {
    if (!window.location.hash.match(/^#option-[1-5]$/)) return;
    optionBoard.reset();
    optionBoard.load();
  });

  window.addEventListener('storage', (event) => {
    if (event.key !== POSTS_STORAGE_KEY) return;
    aboutBoard.load();
    optionBoard.load();
  });

  applySession(isAdmin);
  aboutBoard.load();
  optionBoard.load();
}
