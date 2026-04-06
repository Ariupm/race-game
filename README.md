# 🏃 双人跑酷比赛游戏

Telegram Mini App - 双人实时对战跑酷游戏

## 功能

- ✅ 双人实时对战
- ✅ WebSocket 实时同步
- ✅ 点击/空格跳跃
- ✅ 障碍物躲避
- ✅ 距离计分
- ✅ 游戏结束判定

## 部署到 Render.com（免费）

### 步骤 1: 注册 Render
1. 访问 https://render.com
2. 点击 "Get Started" 注册（可以用 GitHub 登录）

### 步骤 2: 创建 Web Service
1. 点击 "New" → "Web Service"
2. 连接 GitHub（如果没连的话）
3. 选择 "Public Git Repository"
4. 输入 Git URL（需要先 push 到 GitHub）

### 步骤 3: 配置
```
Name: race-game
Environment: Node
Build Command: npm install
Start Command: npm start
Instance Type: Free
```

### 步骤 4: 创建并等待
点击 "Create Web Service"，等待部署完成

部署后会得到一个 URL：`https://race-game.onrender.com`

## 配置 Telegram Mini App

### 1. 在 BotFather 设置
```
/newapp
选择你的 bot
输入 Short Name: racegame
输入 Title: 双人跑酷比赛
输入 Description: 双人实时对战跑酷游戏
输入 URL: https://race-game.onrender.com
上传截图（可选）
```

### 2. 在群组中使用
发送命令：
```
@你的botname racegame
```

会显示一个按钮，点击进入游戏！

## 本地测试

```bash
cd race-game
npm install
npm start
```

访问 http://localhost:3000

## 玩法

1. 两个人点击按钮进入游戏
2. 等待两人都加入后自动开始
3. 点击屏幕或按空格跳跃
4. 躲避障碍物
5. 跑得远的获胜！

## 文件结构

```
race-game/
├── package.json
├── server.js          # WebSocket 服务器
├── public/
│   └── index.html     # 游戏前端
└── README.md
```