const path = require('path');
const express = require('express');
const { getDatabaseStatus } = require('./config/db');
const { createItemsRouter, defaultItemStore } = require('./routes/items');

/**
 * Build and configure the Express application.
 * Dependencies can be injected for automated testing.
 */
function createApp({
  itemStore = defaultItemStore,
  getDbStatus = getDatabaseStatus
} = {}) {
  const app = express();

  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // Handle malformed JSON request bodies with 400 Bad Request
  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({
        error: 'Invalid JSON payload',
        details: ['Malformed JSON syntax in request body.']
      });
    }
    return next(err);
  });

  // GET /api/health -> 200 OK service and database status check
  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'cloud-paas-inventory-tracker',
      database: getDbStatus(),
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/items', createItemsRouter(itemStore));

  // Fallback for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  // Global error handler
  app.use((err, _req, res, _next) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({
      error: 'Internal server error'
    });
  });

  return app;
}

module.exports = { createApp };
