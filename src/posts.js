import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const adminEmail = 'quitterdancer@gmail.com';
const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
  : null;

const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function mapPost(row) {
  return {
    id: row.id,
    text: row.text,
    page: row.page || 'about',
    createdAt: Date.parse(row.created_at),
  };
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
  let session = null;
  let editingId = null;
  let isSaving = false;
  let requestVersion = 0;

  function showEmpty(message) {
    emptyState.textContent = message;
    feed.replaceChildren(emptyState);
  }

  function renderPosts() {
    if (posts.length === 0) {
      showEmpty(session ? '还没有内容，写下第一条吧。' : '还没有内容。');
      return;
    }

    const fragment = document.createDocumentFragment();
    posts.forEach((post) => fragment.append(createPostElement(post, Boolean(session))));
    feed.replaceChildren(fragment);
  }

  function resetComposer() {
    editingId = null;
    textarea.value = '';
    textarea.removeAttribute('aria-invalid');
    submitButton.textContent = createLabel;
    cancelEditButton.hidden = true;
  }

  function applySession(nextSession) {
    const identityChanged = session?.user?.id !== nextSession?.user?.id;
    session = nextSession;
    form.hidden = !session;
    if (identityChanged) resetComposer();
    renderPosts();
  }

  async function load() {
    const version = ++requestVersion;
    showEmpty('正在读取内容……');
    const { data, error } = await supabase
      .from('posts')
      .select('id,text,created_at,page')
      .eq('page', getPage())
      .order('created_at', { ascending: true });

    if (version !== requestVersion) return;
    if (error) {
      showEmpty('内容暂时无法读取，请稍后再试。');
      return;
    }

    posts = data.map(mapPost);
    renderPosts();
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!session || isSaving) return;
    const text = textarea.value.trim();

    if (!text) {
      textarea.setAttribute('aria-invalid', 'true');
      feedback.textContent = '先写一点内容再发布。';
      textarea.focus();
      return;
    }

    isSaving = true;
    submitButton.disabled = true;
    feedback.textContent = editingId ? '正在保存修改……' : '正在发布……';
    const request = editingId
      ? supabase.from('posts').update({ text }).eq('id', editingId).eq('page', getPage())
      : supabase.from('posts').insert({ text, page: getPage() });
    const { data, error } = await request.select('id,text,created_at,page').single();
    isSaving = false;
    submitButton.disabled = false;

    if (error) {
      feedback.textContent = '操作没有完成，请确认管理员登录状态后再试。';
      return;
    }

    const savedPost = mapPost(data);
    if (editingId) {
      posts = posts.map((post) => post.id === editingId ? savedPost : post);
      feedback.textContent = '修改已保存。';
    } else {
      posts.push(savedPost);
      feedback.textContent = '内容已发布。';
    }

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

  feed.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button || !session || isSaving) return;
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
      isSaving = true;
      button.disabled = true;
      const { error } = await supabase
        .from('posts')
        .delete()
        .eq('id', id)
        .eq('page', getPage());
      isSaving = false;
      button.disabled = false;

      if (error) {
        feedback.textContent = '删除失败，请确认管理员登录状态后再试。';
        return;
      }

      posts = posts.filter((item) => item.id !== id);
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
    requestVersion += 1;
    posts = [];
    feedback.textContent = '';
    resetComposer();
  }

  return { applySession, load, reset };
}

function getOptionPage() {
  return window.location.hash.match(/^#option-([1-5])$/)?.[0].slice(1) || 'option-1';
}

export async function initPosts() {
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
  const loginSubmit = document.querySelector('#login-submit');
  const loginFeedback = document.querySelector('#login-feedback');
  const passwordInput = document.querySelector('#admin-password');
  let session = null;
  let lastRightClickAt = 0;

  function applySession(nextSession) {
    session = nextSession;
    logoutButton.hidden = !session;
    if (session) passwordInput.value = '';
    aboutBoard.applySession(session);
    optionBoard.applySession(session);
  }

  function openLogin() {
    if (window.location.hash !== '#about' || session) return;
    loginFeedback.textContent = supabase ? '' : '后端尚未配置，暂时无法登录。';
    passwordInput.value = '';
    passwordInput.disabled = !supabase;
    loginSubmit.disabled = !supabase;
    authDialog.showModal();
    requestAnimationFrame(() => {
      if (supabase) passwordInput.focus();
      else authDialogClose.focus();
    });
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

  if (!supabase) {
    applySession(null);
    document.querySelector('#post-feed-empty').textContent = '后端尚未配置。';
    document.querySelector('#option-feed-empty').textContent = '后端尚未配置。';
    return;
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const password = passwordInput.value;
    if (!password) {
      loginFeedback.textContent = '请输入密码。';
      passwordInput.focus();
      return;
    }

    loginSubmit.disabled = true;
    loginFeedback.textContent = '正在进入……';
    const { data, error } = await supabase.auth.signInWithPassword({
      email: adminEmail,
      password,
    });
    loginSubmit.disabled = false;

    if (error) {
      loginFeedback.textContent = '密码不正确，请再试一次。';
      passwordInput.select();
      return;
    }

    loginFeedback.textContent = '';
    applySession(data.session);
    authDialog.close();
  });

  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    const { error } = await supabase.auth.signOut();
    logoutButton.disabled = false;
    if (error) {
      document.querySelector('#post-feedback').textContent = '退出失败，请稍后再试。';
      return;
    }
    applySession(null);
  });

  supabase.auth.onAuthStateChange((event, nextSession) => {
    applySession(nextSession);
    if (event === 'SIGNED_IN' && authDialog.open) authDialog.close();
  });

  window.addEventListener('hashchange', () => {
    if (!window.location.hash.match(/^#option-[1-5]$/)) return;
    optionBoard.reset();
    optionBoard.load();
  });

  const { data, error } = await supabase.auth.getSession();
  if (error) document.querySelector('#post-feedback').textContent = '登录状态暂时无法读取。';
  applySession(data.session);
  await Promise.all([aboutBoard.load(), optionBoard.load()]);
}
