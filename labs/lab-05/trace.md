## DevTools Observation

- **Method:** POST
- **URL:** `http://localhost:3000/messages`
- **Status Code:** 201 Created
- **Request Body:**
  ```json
  { "content": "why" }
  ```
- **Response Body:**
  ```json
  { "id": 4, "content": "why", "created_at": "2026-12-01 07:07:46" }
  ```


## Code Trace

Step-by-step trace of posting `"why"` from the browser through Express and SQLite back to the UI:

1. **Frontend form submit & request (`labs/lab-05/message-wall/public/app.js`):**
   - When the user submits `#messageForm` (defined in `public/index.html` lines 14–25), the anonymous `submit` event listener runs (`public/app.js` lines 68–104).
   - It calls `event.preventDefault()` (line 69) so the browser does not reload the page, trims `messageInput.value` (line 70), disables `#submitButton` (line 77), and sends an HTTP `POST` request to `/messages` using `fetch('/messages', ...)` (lines 81–87) with header `Content-Type: application/json` and body `JSON.stringify({ content })` (`{"content":"why"}`).

2. **Backend middleware & route handler (`labs/lab-05/message-wall/server.js`):**
   - `express.json()` (`server.js` line 11) parses the JSON request body into `req.body`, and the logging middleware (`server.js` lines 14–17) logs `[timestamp] POST /messages` to the server console.
   - `app.post('/messages', ...)` (`server.js` lines 33–47) reads and trims `req.body.content` (lines 34–35), confirms it is non-empty (lines 37–39), and calls `await saveMessage(content)` (line 42).

3. **Database insert & read-back (`labs/lab-05/message-wall/db.js`):**
   - `saveMessage(content)` (`db.js` lines 80–95) calls `runQuery` (lines 15–25) to execute:
     ```sql
     INSERT INTO messages (content) VALUES (?)
     ```
     (`db.js` lines 82–85), passing `["why"]` as the parameter and receiving `this.lastID` (`4`).
   - It then calls `getQuery` (lines 30–40) to execute:
     ```sql
     SELECT id, content, created_at FROM messages WHERE id = ?
     ```
     (`db.js` lines 86–89), passing `[4]`, and returns `{ id: 4, content: "why", created_at: "2026-12-01 07:07:46" }` (line 90).

4. **Response back to the browser & UI refresh (`server.js` -> `public/app.js`):**
   - `app.post('/messages', ...)` sends HTTP `201 Created` with that saved row as JSON via `res.status(201).json(savedMessage)` (`server.js` line 43).
   - Back in `public/app.js`, `await response.json()` parses the response (line 89), clears `#messageInput` (line 94), sets status `"Message posted!"` via `setStatus` (line 95), and calls `await loadMessages()` (line 96).
   - `loadMessages()` (`public/app.js` lines 54–66) sends `GET /messages` (line 56) -> handled by `app.get('/messages', ...)` (`server.js` lines 23–30) -> `getAllMessages()` (`db.js` lines 100–109), which runs `SELECT id, content, created_at FROM messages ORDER BY id DESC` (line 103) -> `renderMessages(messages)` (`public/app.js` lines 25–52) updates `#messageList` in the DOM.
