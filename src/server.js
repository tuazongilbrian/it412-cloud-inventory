require('dotenv').config();

const { connectDatabase } = require('./config/db');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const MONGODB_URI = process.env.MONGODB_URI;

async function startServer() {
  try {
    await connectDatabase(MONGODB_URI);
    console.log('Connected to MongoDB Atlas.');

    const app = createApp();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
