const path = require('path');
const express = require('express');
const cors = require('cors');
const { initDb, saveMessage, getAllMessages } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable Cross-Origin Resource Sharing (CORS) and JSON request body parsing
app.use(cors());
app.use(express.json());

// Log every incoming HTTP request to the console
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// Serve static frontend files (HTML, CSS, JS) from the public/ folder
app.use(express.static(path.join(__dirname, 'public')));

// GET /messages -> retrieve all messages from SQLite
app.get('/messages', async (req, res) => {
  try {
    const messages = await getAllMessages();
    res.status(200).json(messages);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve messages' });
  }
});

// POST /messages -> validate input, save to SQLite, return saved message (201)
app.post('/messages', async (req, res) => {
  const rawContent = req.body && req.body.content;
  const content = typeof rawContent === 'string' ? rawContent.trim() : '';

  if (!content) {
    return res.status(400).json({ error: 'Message content is required' });
  }

  try {
    const savedMessage = await saveMessage(content);
    res.status(201).json(savedMessage);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save message' });
  }
});

// Handle malformed JSON payloads cleanly
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }
  console.error('Unexpected server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Initialize the database table before starting the HTTP server
async function startServer() {
  try {
    await initDb();
    app.listen(PORT, () => {
      console.log(`Digital Message Wall server running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Could not start server:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
