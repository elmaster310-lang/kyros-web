const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Base de datos SQLite para memoria
const dbPath = path.join(__dirname, 'memory.sqlite');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS memory (
    userId TEXT,
    role TEXT,
    text TEXT,
    createdAt TEXT
  )`);
});

// Guardar mensaje
function saveMessage(userId, role, text) {
  db.run(`INSERT INTO memory (userId, role, text, createdAt) VALUES (?,?,?,?)`,
    [userId, role, text, new Date().toISOString()]);
}

// Consultar GPT4All (Hugging Face)
async function queryModel(prompt) {
  const resp = await axios.post('https://api-inference.huggingface.co/models/nomic-ai/gpt4all-j', {
    inputs: prompt,
    parameters: { max_new_tokens: 200 }
  }, {
    headers: { Authorization: `Bearer HUGGINGFACE_API_KEY` }
  });
  return resp.data?.generated_text || "Lo siento, no pude generar la respuesta.";
}

// Endpoint principal
app.post('/api/chat', async (req, res) => {
  try {
    const { userId = 'anon', message } = req.body;
    if (!message) return res.status(400).json({ error: 'message required' });

    saveMessage(userId, 'user', message);

    const prompt = `Eres Kyros, un asistente amigable, cercano y motivador.
Usuario dice: "${message}"`;

    const reply = await queryModel(prompt);

    saveMessage(userId, 'assistant', reply);

    res.json({ reply });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server_error', details: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Kyros cloud backend listening on port ${PORT}`));
