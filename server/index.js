import express from 'express';
import { fileURLToPath } from 'node:url';
import { migrate } from './db.js';
import { api } from './routes.js';

const app = express();
app.use(express.json());
app.use('/api', api);
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

await migrate();

const port = Number(process.env.PORT) || 4100;
app.listen(port, (err) => {
  if (err) {
    console.error(`Could not start on port ${port}: ${err.message}. Set PORT in .env to a free port.`);
    process.exit(1);
  }
  console.log(`archies_tracker running at http://localhost:${port}`);
});
