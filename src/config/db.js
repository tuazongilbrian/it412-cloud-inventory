const mongoose = require('mongoose');

/**
 * Connect to MongoDB Atlas using the provided connection string.
 */
async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    throw new Error(
      'Missing MONGODB_URI environment variable. Add it to .env locally or in Render Environment Variables.'
    );
  }

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000
  });

  return mongoose.connection;
}

/**
 * Return a human-readable Mongoose connection state label.
 */
function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };

  return states[mongoose.connection.readyState] || 'unknown';
}

module.exports = {
  connectDatabase,
  getDatabaseStatus
};
