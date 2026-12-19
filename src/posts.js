import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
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

export async function initPosts() {
  const form = document.querySelector('#post-form');
  const feed = document.querySelector('#post-feed');
  const emptyState = document.querySelector('#post-feed-empty');
  const textarea = document.querySelector('#post-content');
  const feedback = document.querySelector('#post-feedback');
  const submitButton = document.querySelector('#post-submit');
  const cancelEditButton = document.querySelector('#cancel-edit');
  const authToggle = document.querySelector('#auth-toggle');
  const authDialog = document.querySelector('#auth-dialog');
  const authDialogClose = document.querySelector('#auth-dialog-close');
  const loginForm = document.querySelector('#login-form');
  const loginSubmit = document.querySelector('#login-submit');
  const loginFeedback = document.querySelector('#login-feedback');
  const emailInput = document.querySelector('#admin-email');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let posts = [];
  let session = null;
  let editingId = null;
  let isSaving = false;

  function showEmpty(message) {
    emptyState.textContent = message;
    feed.replaceChildren(emptyState);
  }

  function renderPosts() {
    if (posts.length === 0) {
      showEmpty(session ? '还没有动态，写下第一条吧。' : '还没有动态。');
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
    submitButton.textContent = '发布动态';
    cancelEditButton.hidden = true;
  }

  function applySession(nextSession) {
    const identityChanged = session?.user?.id !== nextSession?.user?.id;
    session = nextSession;
    form.hidden = !session;
    authToggle.textContent = session ? '退出登录' : '管理员登录';
    if (identityChanged) resetComposer();
    renderPosts();
  }

  async function loadPosts() {
    showEmpty('正在读取动态……');
    const { data, error } = await supabase
      .from('posts')
      .select('id,text,created_at')
      .order('created_at', { ascending: true });

    if (error) {
      showEmpty('动态暂时无法读取，请稍后再试。');
      return;
    }

    posts = data.map(mapPost);
    renderPosts();
  }

  if (!supabase) {
    showEmpty('后端尚未配置。');
    authToggle.disabled = true;
    return;
  }

  authToggle.addEventListener('click', async () => {
    if (!session) {
      loginFeedback.textContent = '';
      authDialog.showModal();
      emailInput.focus();
      return;
    }

    authToggle.disabled = true;
    const { error } = await supabase.auth.signOut();
    authToggle.disabled = false;
    if (error) feedback.textContent = '退出登录失败，请稍后再试。';
  });

  authDialogClose.addEventListener('click', () => authDialog.close());
  authDialog.addEventListener('click', (event) => {
    if (event.target !== authDialog) return;
    const rect = authDialog.getBoundingClientRect();
    const outside = event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom;
    if (outside) authDialog.close();
  });

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = emailInput.value.trim();

    if (!email || !emailInput.validity.valid) {
      loginFeedback.textContent = '请输入有效的管理员邮箱。';
      emailInput.focus();
      return;
    }

    loginSubmit.disabled = true;
    loginFeedback.textContent = '正在发送……';
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}#about`,
      },
    });
    loginSubmit.disabled = false;
    loginFeedback.textContent = error
      ? '登录链接发送失败，请确认管理员邮箱后再试。'
      : '登录链接已发送，请查收邮件。';
  });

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
      ? supabase.from('posts').update({ text }).eq('id', editingId)
      : supabase.from('posts').insert({ text });
    const { data, error } = await request.select('id,text,created_at').single();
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
      feedback.textContent = '动态已发布。';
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
      if (!window.confirm('确定删除这条动态吗？此操作无法撤销。')) return;
      isSaving = true;
      button.disabled = true;
      const { error } = await supabase.from('posts').delete().eq('id', id);
      isSaving = false;
      button.disabled = false;

      if (error) {
        feedback.textContent = '删除失败，请确认管理员登录状态后再试。';
        return;
      }

      posts = posts.filter((item) => item.id !== id);
      if (editingId === id) resetComposer();
      feedback.textContent = '动态已删除。';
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

  supabase.auth.onAuthStateChange((event, nextSession) => {
    applySession(nextSession);
    if (event === 'SIGNED_IN' && authDialog.open) authDialog.close();
  });

  const { data, error } = await supabase.auth.getSession();
  if (error) feedback.textContent = '登录状态暂时无法读取。';
  applySession(data.session);
  await loadPosts();
}
