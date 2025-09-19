const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || '*', methods: ['GET', 'POST'] }
});

const rooms = {}; // Track users per room

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join-room', (roomId) => {
    if (!roomId || roomId.trim() === '') {
      return socket.emit('error', 'Invalid meeting ID');
    }
    socket.join(roomId);
    if (!rooms[roomId]) rooms[roomId] = new Set();
    rooms[roomId].add(socket.id);

    io.to(roomId).emit('user-joined', { id: socket.id, users: Array.from(rooms[roomId]) });
    console.log(`User ${socket.id} joined meeting ${roomId}, total users: ${rooms[roomId].size}`);
  });

  socket.on('offer', (data) => {
    if (data.roomId) socket.to(data.roomId).emit('offer', { offer: data.offer, from: socket.id });
  });

  socket.on('answer', (data) => {
    if (data.roomId) socket.to(data.roomId).emit('answer', { answer: data.answer, from: socket.id });
  });

  socket.on('ice-candidate', (data) => {
    if (data.roomId) socket.to(data.roomId).emit('ice-candidate', { candidate: data.candidate, from: socket.id });
  });

  socket.on('disconnect', () => {
    Object.keys(rooms).forEach(roomId => {
      if (rooms[roomId].has(socket.id)) {
        rooms[roomId].delete(socket.id);
        io.to(roomId).emit('user-left', { id: socket.id, users: Array.from(rooms[roomId]) });
        if (rooms[roomId].size === 0) delete rooms[roomId]; // Cleanup empty rooms
        console.log(`User ${socket.id} left meeting ${roomId}, remaining: ${rooms[roomId]?.size || 0}`);
      }
    });
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});