const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const TILE_SIZE = 40;
const COLS = 20;
const ROWS = 15;

let gameState = 'menu'; // menu, playing, paused, gameover
let score = 0;
let lives = 3;
let level = 1;

// 方向常量
const DIR = { UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3 };

// 地图 (0=空地, 1=砖墙, 2=铁墙, 3=基地)
const MAPS = [
    [
        "11111111111111111111",
        "10000000000000000001",
        "10110111111110110101",
        "10100000000000010101",
        "10101112222111010101",
        "10001000000001000001",
        "11101001111001011111",
        "10000001111000000001",
        "10111111111111111101",
        "10100000000000000001",
        "10101111111111110101",
        "10001000000000010101",
        "11101012222111010111",
        "10000000000000000001",
        "11111111131111111111"
    ],
    [
        "11111111111111111111",
        "10000000011000000001",
        "10111111011011111011",
        "10100000000000000001",
        "10101112222211101011",
        "10001000000000000001",
        "11101001111111010111",
        "10000001111111000001",
        "10111111100111111101",
        "10100000000000000001",
        "10101112222211101011",
        "10001000000001000001",
        "11101011111101011111",
        "10000000000000000001",
        "11111111131111111111"
    ]
];

let map = [];
let base = { x: 9, y: 14, alive: true };

class Bullet {
    constructor(x, y, dir, owner) {
        this.x = x;
        this.y = y;
        this.dir = dir;
        this.owner = owner; // 'player' or 'enemy'
        this.speed = 6;
        this.width = 6;
        this.height = 6;
        this.alive = true;
    }

    update() {
        if (!this.alive) return;
        switch (this.dir) {
            case DIR.UP: this.y -= this.speed; break;
            case DIR.RIGHT: this.x += this.speed; break;
            case DIR.DOWN: this.y += this.speed; break;
            case DIR.LEFT: this.x -= this.speed; break;
        }

        // 边界检测
        if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height) {
            this.alive = false;
            return;
        }

        this.checkMapCollision();
    }

    checkMapCollision() {
        const col = Math.floor(this.x / TILE_SIZE);
        const row = Math.floor(this.y / TILE_SIZE);

        if (row >= 0 && row < ROWS && col >= 0 && col < COLS) {
            const tile = map[row][col];
            if (tile === 1) {
                map[row][col] = 0;
                this.alive = false;
                createParticles(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2);
            } else if (tile === 2) {
                this.alive = false;
                createParticles(this.x, this.y, 3);
            } else if (tile === 3) {
                this.alive = false;
                base.alive = false;
                createParticles(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2, 20);
                gameOver();
            }
        }
    }

    draw() {
        if (!this.alive) return;
        ctx.fillStyle = this.owner === 'player' ? '#ffcc00' : '#ff3333';
        ctx.fillRect(this.x - 3, this.y - 3, 6, 6);
    }
}

class Tank {
    constructor(x, y, dir, isPlayer = false) {
        this.x = x;
        this.y = y;
        this.dir = dir;
        this.isPlayer = isPlayer;
        this.speed = isPlayer ? 3 : 1.5;
        this.width = 34;
        this.height = 34;
        this.alive = true;
        this.cooldown = 0;
        this.moveCooldown = 0;
        this.changeDirTimer = 0;
    }

    update() {
        if (!this.alive) return;
        if (this.cooldown > 0) this.cooldown--;

        if (this.isPlayer) {
            this.handleInput();
        } else {
            this.aiUpdate();
        }

        // 边界限制
        this.x = Math.max(0, Math.min(canvas.width - this.width, this.x));
        this.y = Math.max(0, Math.min(canvas.height - this.height, this.y));
    }

    handleInput() {
        let nx = this.x, ny = this.y;
        let moved = false;

        if (keys['KeyW'] || keys['ArrowUp']) {
            ny -= this.speed; this.dir = DIR.UP; moved = true;
        } else if (keys['KeyS'] || keys['ArrowDown']) {
            ny += this.speed; this.dir = DIR.DOWN; moved = true;
        } else if (keys['KeyA'] || keys['ArrowLeft']) {
            nx -= this.speed; this.dir = DIR.LEFT; moved = true;
        } else if (keys['KeyD'] || keys['ArrowRight']) {
            nx += this.speed; this.dir = DIR.RIGHT; moved = true;
        }

        if (moved && !this.checkCollision(nx, ny)) {
            this.x = nx;
            this.y = ny;
        }

        if (keys['Space'] && this.cooldown === 0) {
            this.shoot();
            this.cooldown = 15;
        }
    }

    aiUpdate() {
        this.moveCooldown--;
        this.changeDirTimer--;

        if (this.changeDirTimer <= 0) {
            this.dir = Math.floor(Math.random() * 4);
            this.changeDirTimer = Math.random() * 60 + 30;
        }

        if (this.moveCooldown <= 0) {
            let nx = this.x, ny = this.y;
            switch (this.dir) {
                case DIR.UP: ny -= this.speed; break;
                case DIR.RIGHT: nx += this.speed; break;
                case DIR.DOWN: ny += this.speed; break;
                case DIR.LEFT: nx -= this.speed; break;
            }

            if (!this.checkCollision(nx, ny)) {
                this.x = nx;
                this.y = ny;
            } else {
                this.dir = Math.floor(Math.random() * 4);
            }

            // 随机射击
            if (Math.random() < 0.02 && this.cooldown === 0) {
                this.shoot();
                this.cooldown = 40;
            }
        }
    }

    shoot() {
        let bx = this.x + this.width / 2;
        let by = this.y + this.height / 2;
        bullets.push(new Bullet(bx, by, this.dir, this.isPlayer ? 'player' : 'enemy'));
    }

    checkCollision(nx, ny) {
        const points = [
            [nx, ny],
            [nx + this.width, ny],
            [nx, ny + this.height],
            [nx + this.width, ny + this.height]
        ];

        for (let [px, py] of points) {
            const col = Math.floor(px / TILE_SIZE);
            const row = Math.floor(py / TILE_SIZE);
            if (row >= 0 && row < ROWS && col >= 0 && col < COLS) {
                if (map[row][col] !== 0) return true;
            }
        }

        // 与其他坦克碰撞
        for (let tank of tanks) {
            if (tank !== this && tank.alive) {
                if (nx < tank.x + tank.width && nx + this.width > tank.x &&
                    ny < tank.y + tank.height && ny + this.height > tank.y) {
                    return true;
                }
            }
        }

        return false;
    }

    draw() {
        if (!this.alive) return;

        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.rotate(this.dir * Math.PI / 2);

        // 坦克身体
        ctx.fillStyle = this.isPlayer ? '#44aa44' : '#cc3333';
        ctx.fillRect(-17, -17, 34, 34);

        // 坦克履带
        ctx.fillStyle = '#333';
        ctx.fillRect(-17, -17, 8, 34);
        ctx.fillRect(9, -17, 8, 34);

        // 炮塔
        ctx.fillStyle = this.isPlayer ? '#66cc66' : '#dd5555';
        ctx.fillRect(-10, -10, 20, 20);

        // 炮管
        ctx.fillStyle = '#222';
        ctx.fillRect(-3, -17, 6, 14);

        ctx.restore();
    }
}

class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 6;
        this.vy = (Math.random() - 0.5) * 6;
        this.life = 20;
        this.color = `rgb(255, ${Math.floor(Math.random() * 150 + 50)}, 0)`;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.life / 20;
        ctx.fillRect(this.x - 2, this.y - 2, 4, 4);
        ctx.globalAlpha = 1;
    }
}

let tanks = [];
let bullets = [];
let particles = [];
let keys = {};
let player;

function createParticles(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y));
    }
}

function loadMap(levelIndex) {
    const mapData = MAPS[(levelIndex - 1) % MAPS.length];
    map = [];
    for (let row = 0; row < ROWS; row++) {
        let rowArr = [];
        for (let col = 0; col < COLS; col++) {
            rowArr.push(parseInt(mapData[row][col]));
        }
        map.push(rowArr);
    }
    base = { x: 9, y: 14, alive: true };
}

function spawnEnemies() {
    const enemyPositions = [
        { x: 0, y: 0 },
        { x: 360, y: 0 },
        { x: 760, y: 0 }
    ];

    const enemyCount = Math.min(3 + level, 6);
    for (let i = 0; i < enemyCount; i++) {
        const pos = enemyPositions[i % enemyPositions.length];
        tanks.push(new Tank(pos.x + 3, pos.y + 3, DIR.DOWN, false));
    }
}

function startGame() {
    gameState = 'playing';
    score = 0;
    lives = 3;
    level = 1;
    startLevel();
    document.getElementById('startBtn').style.display = 'none';
    document.getElementById('restartBtn').style.display = 'inline-block';
    updateUI();
}

function startLevel() {
    loadMap(level);
    tanks = [];
    bullets = [];
    particles = [];

    player = new Tank(360, 520, DIR.UP, true);
    tanks.push(player);

    spawnEnemies();
}

function gameOver() {
    gameState = 'gameover';
    document.getElementById('startBtn').style.display = 'inline-block';
    document.getElementById('restartBtn').style.display = 'none';
}

function update() {
    if (gameState !== 'playing') return;

    bullets.forEach(b => b.update());
    bullets = bullets.filter(b => b.alive);

    tanks.forEach(t => t.update());

    particles.forEach(p => p.update());
    particles = particles.filter(p => p.life > 0);

    // 子弹与坦克碰撞
    for (let bullet of bullets) {
        if (!bullet.alive) continue;
        for (let tank of tanks) {
            if (!tank.alive) continue;
            if (bullet.owner === 'player' && tank.isPlayer) continue;
            if (bullet.owner === 'enemy' && !tank.isPlayer) continue;

            if (bullet.x > tank.x && bullet.x < tank.x + tank.width &&
                bullet.y > tank.y && bullet.y < tank.y + tank.height) {
                bullet.alive = false;
                tank.alive = false;
                createParticles(tank.x + tank.width / 2, tank.y + tank.height / 2, 15);

                if (!tank.isPlayer) {
                    score += 100;
                }
            }
        }
    }

    // 检查玩家是否死亡
    if (!player.alive) {
        lives--;
        if (lives > 0) {
            player = new Tank(360, 520, DIR.UP, true);
            tanks.push(player);
        } else {
            gameOver();
        }
    }

    // 检查关卡完成
    const enemiesAlive = tanks.filter(t => !t.isPlayer && t.alive).length;
    if (enemiesAlive === 0) {
        level++;
        startLevel();
    }

    updateUI();
}

function drawMap() {
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            const tile = map[row][col];
            const x = col * TILE_SIZE;
            const y = row * TILE_SIZE;

            if (tile === 1) {
                ctx.fillStyle = '#8B4513';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                ctx.fillStyle = '#A0522D';
                ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            } else if (tile === 2) {
                ctx.fillStyle = '#666';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                ctx.fillStyle = '#888';
                ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
                ctx.fillStyle = '#555';
                ctx.fillRect(x + 8, y + 8, TILE_SIZE - 16, TILE_SIZE - 16);
            } else if (tile === 3) {
                ctx.fillStyle = base.alive ? '#00ffff' : '#333';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                ctx.fillStyle = base.alive ? '#88ffff' : '#444';
                ctx.font = '20px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('基', x + TILE_SIZE / 2, y + TILE_SIZE / 2);
            }
        }
    }
}

function draw() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawMap();

    bullets.forEach(b => b.draw());
    tanks.forEach(t => t.draw());
    particles.forEach(p => p.draw());

    if (gameState === 'menu') {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#ffcc00';
        ctx.font = 'bold 48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('坦克大战', canvas.width / 2, canvas.height / 2 - 30);
        ctx.font = '20px Arial';
        ctx.fillStyle = '#fff';
        ctx.fillText('点击"开始游戏"按钮开始', canvas.width / 2, canvas.height / 2 + 30);
    } else if (gameState === 'gameover') {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#ff3333';
        ctx.font = 'bold 48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('游戏结束', canvas.width / 2, canvas.height / 2 - 30);
        ctx.fillStyle = '#fff';
        ctx.font = '24px Arial';
        ctx.fillText(`最终分数: ${score}`, canvas.width / 2, canvas.height / 2 + 30);
    }
}

function updateUI() {
    document.getElementById('lives').textContent = lives;
    document.getElementById('score').textContent = score;
    document.getElementById('level').textContent = level;
}

function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// 输入处理
document.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyP') {
        if (gameState === 'playing') {
            gameState = 'paused';
        } else if (gameState === 'paused') {
            gameState = 'playing';
        }
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', () => {
    startGame();
});

// 启动游戏循环
gameLoop();
