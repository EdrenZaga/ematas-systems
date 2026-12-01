const messageForm = document.getElementById('messageForm');
const messageInput = document.getElementById('messageInput');
const messageList = document.getElementById('messageList');
const submitButton = document.getElementById('submitButton');
const statusMessage = document.getElementById('statusMessage');

function setStatus(text, isSuccess = false) {
  statusMessage.textContent = text;
  statusMessage.classList.toggle('success', isSuccess);
}

function formatTimestamp(rawTimestamp) {
  if (!rawTimestamp) return '';
  // SQLite CURRENT_TIMESTAMP uses "YYYY-MM-DD HH:MM:SS" in UTC
  const isoString = rawTimestamp.includes('T')
    ? rawTimestamp
    : `${rawTimestamp.replace(' ', 'T')}Z`;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return rawTimestamp;
  }
  return date.toLocaleString();
}

function renderMessages(messages) {
  messageList.innerHTML = '';

  if (!messages.length) {
    const emptyItem = document.createElement('li');
    emptyItem.className = 'empty-state';
    emptyItem.textContent = 'No messages yet. Be the first to post!';
    messageList.appendChild(emptyItem);
    return;
  }

  for (const msg of messages) {
    const item = document.createElement('li');
    item.className = 'message-card';

    const contentEl = document.createElement('p');
    contentEl.className = 'message-content';
    contentEl.textContent = msg.content;

    const metaEl = document.createElement('div');
    metaEl.className = 'message-meta';
    metaEl.textContent = `#${msg.id} • ${formatTimestamp(msg.created_at)}`;

    item.appendChild(contentEl);
    item.appendChild(metaEl);
    messageList.appendChild(item);
  }
}

async function loadMessages() {
  try {
    const response = await fetch('/messages');
    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }
    const messages = await response.json();
    renderMessages(messages);
  } catch (err) {
    console.error('Failed to load messages:', err);
    setStatus('Could not load messages. Please refresh the page.');
  }
}

messageForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const content = messageInput.value.trim();

  if (!content) {
    setStatus('Please type a message before submitting.');
    return;
  }

  submitButton.disabled = true;
  setStatus('');

  try {
    const response = await fetch('/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ content }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `Server returned ${response.status}`);
    }

    messageInput.value = '';
    setStatus('Message posted!', true);
    await loadMessages();
  } catch (err) {
    console.error('Failed to post message:', err);
    setStatus(err.message || 'Could not post message.');
  } finally {
    submitButton.disabled = false;
    messageInput.focus();
  }
});

document.addEventListener('DOMContentLoaded', () => {
  loadMessages();
});
