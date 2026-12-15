// server/src/server.js
import 'dotenv/config';
import app from './app.js';

const PORT = Number(process.env.PORT || 4000);

app.listen(PORT, () => {
  console.log(`Heracles API server listening on http://localhost:${PORT}`);
});