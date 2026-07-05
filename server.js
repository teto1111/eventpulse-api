const express = require('express');
const http = require('http');
const socketio = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Connect to MongoDB (exported so tests can use it)
const connectDB = async (uri) => {
  const mongoUri = uri || process.env.MONGO_URI;
  await mongoose.connect(mongoUri);
  console.log('MongoDB connected');
};

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/events', require('./routes/events'));
app.use('/api/tickets', require('./routes/tickets'));

// Error handler
app.use((err, req, res, next) => {
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode);
  res.json({
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack
  });
});

// Start server only if this file is run directly (not imported in tests)
if (process.env.NODE_ENV !== 'test') {
  (async () => {
    await connectDB();
    const server = http.createServer(app);
    const io = socketio(server, { cors: { origin: '*' } });
    app.set('io', io);
    require('./sockets')(io);
    const PORT = process.env.PORT || 5000;
    server.listen(PORT, () => console.log(`EventPulse API running on port ${PORT}`));
  })();
}

module.exports = { app, connectDB };