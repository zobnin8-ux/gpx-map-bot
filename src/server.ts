import express from 'express';
import path from 'path';

const app = express();

// Serve static files from the public directory
const publicDir = path.resolve(process.cwd(), 'public');
app.use(express.static(publicDir));

// Health check endpoint
app.get('/health', (_req, res) => {
  res.status(200).send('OK');
});

/**
 * Starts the Express server on the specified port.
 */
export function startServer(port: number): void {
  app.listen(port, '0.0.0.0', () => {
    console.log(`[server] Listening on port ${port}`);
    console.log(`[server] Maps served from: ${publicDir}`);
  });
}

export default app;
