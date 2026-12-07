import { closeDatabase, initializeDatabase } from './database/index.ts';

const port = process.env.PORT || 3000;

await initializeDatabase();
const { default: app } = await import('./app.ts');

const server = app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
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
});
