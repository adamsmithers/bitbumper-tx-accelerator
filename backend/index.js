const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Basic route to verify server is running
app.get('/', (req, res) => {
  res.send('The Bit Bumper backend is live!');
});

// Placeholder route for submitting TXs
app.post('/submit-tx', (req, res) => {
  const { txid } = req.body;

  if (!txid) {
    return res.status(400).json({ error: 'TXID is required' });
  }

  // Placeholder response
  return res.json({ success: true, message: `Received TXID: ${txid}` });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
