const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));

// 游戏房间
const rooms = new Map();
const playerRooms = new Map();

// 玩家状态
class Player {
  constructor(ws, name, id) {
    this.ws = ws;
    this.name = name;
    this.id = id;
    this.x = 100;
    this.y = 300;
    this.vy = 0;
    this.score = 0;
    this.isJumping = false;
    this.alive = true;
  }
}

// 游戏房间
class Room {
  constructor(id) {
    this.id = id;
    this.players = [];
    this.obstacles = [];
    this.speed = 5;
    this.distance = 0;
    this.started = false;
    this.gameOver = false;
    this.frameCount = 0;
  }

  addPlayer(player) {
    if (this.players.length < 2) {
      this.players.push(player);
      return true;
    }
    return false;
  }

  start() {
    if (this.players.length === 2) {
      this.started = true;
      this.broadcast({ type: 'start', players: this.players.map(p => ({ id: p.id, name: p.name })) });
      this.gameLoop();
    }
  }

  gameLoop() {
    if (!this.started || this.gameOver) return;

    this.frameCount++;

    // 更新玩家
    this.players.forEach(player => {
      if (!player.alive) return;

      // 重力
      player.vy += 0.8;
      player.y += player.vy;

      // 地面碰撞
      if (player.y >= 300) {
        player.y = 300;
        player.vy = 0;
        player.isJumping = false;
      }

      // 更新分数
      player.score = Math.floor(this.distance);
    });

    // 移动背景（增加距离）
    this.distance += this.speed;

    // 生成障碍物（降低难度：减少频率，降低高度）
    if (this.frameCount % 120 === 0) {
      const height = 20 + Math.random() * 30;  // 高度从 30-80 改为 20-50
      this.obstacles.push({
        x: 900,
        height: height,
        width: 25
      });
    }

    // 移动障碍物
    this.obstacles = this.obstacles.filter(obs => {
      obs.x -= this.speed;
      return obs.x > -50;
    });

    // 碰撞检测
    this.players.forEach(player => {
      if (!player.alive) return;
      
      this.obstacles.forEach(obs => {
        if (player.x + 30 > obs.x && player.x < obs.x + obs.width) {
          if (player.y + 40 > 340 - obs.height) {
            player.alive = false;
          }
        }
      });
    });

    // 检查游戏结束
    const alivePlayers = this.players.filter(p => p.alive);
    if (alivePlayers.length <= 1 && this.players.length === 2) {
      this.gameOver = true;
      const winner = alivePlayers.length === 1 ? alivePlayers[0] : null;
      this.broadcast({
        type: 'gameOver',
        winner: winner ? { id: winner.id, name: winner.name, score: winner.score } : null,
        players: this.players.map(p => ({ id: p.id, name: p.name, score: p.score, alive: p.alive }))
      });
      return;
    }

    // 广播游戏状态
    this.broadcast({
      type: 'update',
      players: this.players.map(p => ({
        id: p.id,
        name: p.name,
        y: p.y,
        score: p.score,
        alive: p.alive
      })),
      obstacles: this.obstacles,
      distance: this.distance
    });

    // 继续循环
    setTimeout(() => this.gameLoop(), 1000 / 60);
  }

  broadcast(data) {
    const msg = JSON.stringify(data);
    this.players.forEach(p => {
      if (p.ws.readyState === WebSocket.OPEN) {
        p.ws.send(msg);
      }
    });
  }
}

// WebSocket 连接处理
wss.on('connection', (ws) => {
  console.log('New connection');

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);

      switch (data.type) {
        case 'join':
          handleJoin(ws, data);
          break;
        case 'jump':
          handleJump(ws, data);
          break;
        case 'restart':
          handleRestart(ws);
          break;
      }
    } catch (e) {
      console.error('Error parsing message:', e);
    }
  });

  ws.on('close', () => {
    handleDisconnect(ws);
  });
});

function handleJoin(ws, data) {
  const { roomId, playerName, playerId } = data;

  let room = rooms.get(roomId);
  if (!room) {
    room = new Room(roomId);
    rooms.set(roomId, room);
  }

  const player = new Player(ws, playerName, playerId);
  
  if (room.addPlayer(player)) {
    playerRooms.set(ws, { room, player });

    ws.send(JSON.stringify({
      type: 'joined',
      playerId: playerId,
      playerIndex: room.players.length,
      totalPlayers: room.players.length
    }));

    // 广播房间状态
    room.broadcast({
      type: 'roomUpdate',
      players: room.players.map(p => ({ id: p.id, name: p.name })),
      ready: room.players.length === 2
    });

    // 如果两个人了，开始游戏
    if (room.players.length === 2) {
      setTimeout(() => room.start(), 1000);
    }
  } else {
    ws.send(JSON.stringify({ type: 'error', message: '房间已满' }));
  }
}

function handleJump(ws, data) {
  const roomInfo = playerRooms.get(ws);
  if (!roomInfo) return;

  const { player } = roomInfo;
  if (!player.isJumping && player.alive) {
    player.vy = -18;  // 跳跃力度从 -15 改为 -18，跳得更高
    player.isJumping = true;
  }
}

function handleRestart(ws) {
  const roomInfo = playerRooms.get(ws);
  if (!roomInfo) return;

  const { room } = roomInfo;
  
  // 重置房间
  room.players.forEach(p => {
    p.x = 100;
    p.y = 300;
    p.vy = 0;
    p.score = 0;
    p.isJumping = false;
    p.alive = true;
  });
  room.obstacles = [];
  room.distance = 0;
  room.frameCount = 0;
  room.gameOver = false;
  room.started = false;

  setTimeout(() => room.start(), 1000);
}

function handleDisconnect(ws) {
  const roomInfo = playerRooms.get(ws);
  if (!roomInfo) return;

  const { room, player } = roomInfo;
  room.players = room.players.filter(p => p.id !== player.id);
  playerRooms.delete(ws);

  if (room.players.length === 0) {
    rooms.delete(room.id);
  } else {
    room.broadcast({
      type: 'playerLeft',
      playerId: player.id,
      playerName: player.name
    });
  }
}

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', rooms: rooms.size });
});

// 主页
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🎮 Race Game server running on port ${PORT}`);
});