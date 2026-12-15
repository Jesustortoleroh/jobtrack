import { closeDatabase, initializeDatabase } from './database/index.ts';

const port = process.env.PORT || 3000;

await initializeDatabase();
const { default: app } = await import('./app.ts');

// Listen on 0.0.0.0 to accept external connections in production (Render)
const server = app.listen(Number(port), '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
});

// Graceful shutdown handler (Render uses SIGTERM, local uses SIGINT)
const shutdown = () => {
  console.log('\nShutting down gracefully...');
  server.close((serverError) => {
    if (serverError) {
      console.error('HTTP server shutdown failed:', serverError);
    }

    void closeDatabase()
      .then(() => {
        process.exitCode = serverError ? 1 : 0;
      })
      .catch((error: unknown) => {
        console.error('Database shutdown failed:', error);
        process.exitCode = 1;
      });
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);