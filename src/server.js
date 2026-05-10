// Entry point — start server only when run directly (not imported for testing)
require('dotenv').config();
const { PORT, NODE_ENV } = require('./config');
const connectDB = require('./db/connect');
const app = require('./app');

const start = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`   Environment: ${NODE_ENV}`);
  });
};

start();
