import express from 'express';
import http from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { SyncState, Player, Item, GameState } from '../../shared/types';

dotenv.config();

const app = express();
app.use(cors());
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'secret123';

// In-memory Game State
let gameState: SyncState = {
  state: 'Lobby',
  timer: 0,
  players: {},
  items: [],
  sunActive: false,
};

let gameLoop: NodeJS.Timeout | null = null;
let sunEventsThisRound = 0;

// Utility to broadcast state to all connected players
const broadcastState = () => io.emit('gameStateUpdate', gameState);

io.on('connection', (socket: Socket) => {
  console.log(`User connected: ${socket.id}`);

  // Player Join Flow
  socket.on('join', (data: { name: string; icon: string }) => {
    gameState.players[socket.id] = {
      id: socket.id,
      name: data.name,
      icon: data.icon,
      x: 400, y: 500, // Initial spawn on the ground
      score: 0,
      eliminated: false,
    };
    broadcastState();
  });

  // Position updates from players
  socket.on('move', (data: { x: number; y: number }) => {
    const player = gameState.players[socket.id];
    if (player && !player.eliminated && gameState.state !== 'Lobby') {
      player.x = data.x;
      player.y = data.y;
    }
  });

  // Seed Collection Logic
  socket.on('collectItem', (itemId: string) => {
    const player = gameState.players[socket.id];
    const itemIndex = gameState.items.findIndex(i => i.id === itemId);
    
    if (player && !player.eliminated && itemIndex !== -1) {
      const item = gameState.items[itemIndex];
      // Server-side distance check (~2 farm tiles)
      const dist = Math.hypot(player.x - item.x, player.y - item.y);
      if (dist < 60) {
        player.score += item.value;
        gameState.items.splice(itemIndex, 1);
        broadcastState();
      }
    }
  });

  // Admin Dashboard Commands
  socket.on('adminCommand', (data: { password: string; command: string; payload?: any }) => {
    if (data.password !== ADMIN_PASSWORD) return socket.emit('error', 'Invalid Admin Password');

    switch (data.command) {
      case 'START_ROUND':
        gameState.state = data.payload as GameState;
        gameState.timer = 60; 
        gameState.items = [];
        sunEventsThisRound = 0;
        gameState.sunActive = false;
        startGameLoop();
        break;
      case 'TRIGGER_SUN':
        if (sunEventsThisRound < 2) {
          gameState.sunActive = true;
          sunEventsThisRound++;
          // Sun resets negative scores to 0 for those in the zone
          Object.values(gameState.players).forEach(p => {
             if (p.score < 0) p.score = 0;
          });
          setTimeout(() => { gameState.sunActive = false; broadcastState(); }, 5000);
        }
        break;
      case 'RESET':
        gameState.state = 'Lobby';
        gameState.items = [];
        gameState.timer = 0;
        if (gameLoop) clearInterval(gameLoop);
        break;
    }
    broadcastState();
  });

  socket.on('disconnect', () => {
    delete gameState.players[socket.id];
    broadcastState();
  });
});

// The Game Engine (Server-side)
function startGameLoop() {
  if (gameLoop) clearInterval(gameLoop);
  
  gameLoop = setInterval(() => {
    if (gameState.timer > 0) {
      gameState.timer -= 1;
      
      // Random Spawning of Seeds vs Weather Hazards
      if (Math.random() > 0.65) {
        const isHazard = Math.random() > 0.75;
        gameState.items.push({
          id: Math.random().toString(36).substring(7),
          type: isHazard ? 'hazard' : 'seed',
          x: Math.random() * 740 + 30,
          y: Math.random() * 300 + 100, 
          value: isHazard ? -10 : 10
        });
      }
    } else {
      // Round End: Eliminate anyone with a negative score
      Object.values(gameState.players).forEach(p => {
        if (p.score < 0) p.eliminated = true;
      });
      clearInterval(gameLoop!);
    }
    broadcastState();
  }, 1000);
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Storm Harvest Server running on port ${PORT}`);
});
