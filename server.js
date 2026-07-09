const express = require('express');
const path = require('path');
const http = require('http');
const socketio = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Serve frontend
app.use(express.static(path.join(__dirname, 'frontend')));

// Make io accessible in routes
const server = http.createServer(app);
const io = socketio(server, { cors: { origin: '*' } });
app.set('io', io);

// Connect to MongoDB
const connectDB = async (uri) => {
  const mongoUri = uri || process.env.MONGO_URI;
  await mongoose.connect(mongoUri);
  console.log('MongoDB connected');
};

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/events', require('./routes/events'));
app.use('/api/tickets', require('./routes/tickets'));

// Socket.io
require('./sockets')(io);

// Error handler
app.use((err, req, res, next) => {
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode);
  res.json({
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack
  });
});

// Start server
const startServer = async () => {
  await connectDB();
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => console.log(`EventPulse API running on port ${PORT}`));
};

if (process.env.NODE_ENV !== 'test') {
  startServer().catch(err => console.error(err));
}

module.exports = { app, connectDB };