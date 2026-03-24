const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('current-score');
const bestScoreEl = document.getElementById('best-score');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreEl = document.getElementById('final-score');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');

let score = 0;
let bestScore = localStorage.getItem('cool-fish-eater-best-score') || 0;
bestScoreEl.textContent = bestScore;

let gameActive = false;
let animationId;

// 游戏对象
let player;
let foods = [];
let particles = [];
let otherFishes = [];

const CONFIG = {
    foodCount: 30,
    fishCount: 10,
    playerBaseSize: 15,
    playerSpeed: 0.1, // 惯性追踪速度
    colors: {
        player: '#ff00ff', // 霓虹粉
        food: '#00ff00',   // 霓虹绿
        fish: '#00f3ff',   // 霓虹蓝
        background: '#0d0d1a'
    }
};

// 工具函数
function random(min, max) {
    return Math.random() * (max - min) + min;
}

// 播放特效
function createParticles(x, y, color) {
    for (let i = 0; i < 15; i++) {
        particles.push(new Particle(x, y, color));
    }
}

class Player {
    constructor() {
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        this.radius = CONFIG.playerBaseSize;
        this.color = CONFIG.colors.player;
        this.targetX = this.x;
        this.targetY = this.y;
    }

    draw() {
        // 绘制鱼身（发光圆）
        ctx.save();
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // 绘制鱼头（指向移动方向）
        const angle = Math.atan2(this.targetY - this.y, this.targetX - this.x);
        ctx.beginPath();
        ctx.moveTo(this.x + Math.cos(angle) * this.radius * 1.5, this.y + Math.sin(angle) * this.radius * 1.5);
        ctx.lineTo(this.x + Math.cos(angle + 2.5) * this.radius, this.y + Math.sin(angle + 2.5) * this.radius);
        ctx.lineTo(this.x + Math.cos(angle - 2.5) * this.radius, this.y + Math.sin(angle - 2.5) * this.radius);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    update() {
        // 缓动跟随鼠标
        this.x += (this.targetX - this.x) * CONFIG.playerSpeed;
        this.y += (this.targetY - this.y) * CONFIG.playerSpeed;
    }
}

class Food {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = random(0, canvas.width);
        this.y = random(0, canvas.height);
        this.radius = random(3, 6);
        this.color = CONFIG.colors.food;
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 8;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.radius = random(1, 3);
        this.velocity = {
            x: random(-2, 2),
            y: random(-2, 2)
        };
        this.alpha = 1;
        this.life = 0.02; // 消失速度
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    update() {
        this.x += this.velocity.x;
        this.y += this.velocity.y;
        this.alpha -= this.life;
    }
}

class OtherFish {
    constructor() {
        this.reset();
    }

    reset() {
        // 从边缘进入
        const side = Math.floor(random(0, 4));
        if (side === 0) { this.x = -50; this.y = random(0, canvas.height); } // 左
        if (side === 1) { this.x = canvas.width + 50; this.y = random(0, canvas.height); } // 右
        if (side === 2) { this.x = random(0, canvas.width); this.y = -50; } // 上
        if (side === 3) { this.x = random(0, canvas.width); this.y = canvas.height + 50; } // 下
        
        this.radius = player ? random(player.radius * 0.5, player.radius * 1.5) : random(10, 20);
        this.color = CONFIG.colors.fish;
        this.speed = random(1, 3);
        
        // 指向随机目标点
        const targetX = random(0, canvas.width);
        const targetY = random(0, canvas.height);
        const angle = Math.atan2(targetY - this.y, targetX - this.x);
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        
        // 离开边界后重置
        if (this.x < -100 || this.x > canvas.width + 100 || this.y < -100 || this.y > canvas.height + 100) {
            this.reset();
        }
    }
}

function init() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    player = new Player();
    foods = [];
    particles = [];
    otherFishes = [];
    score = 0;
    scoreEl.textContent = score;

    for (let i = 0; i < CONFIG.foodCount; i++) {
        foods.push(new Food());
    }
    for (let i = 0; i < CONFIG.fishCount; i++) {
        otherFishes.push(new OtherFish());
    }
}

function handleCollisions() {
    // 吞噬食物
    foods.forEach(food => {
        const dist = Math.hypot(player.x - food.x, player.y - food.y);
        if (dist < player.radius + food.radius) {
            score += 10;
            scoreEl.textContent = score;
            player.radius += 0.2; // 变大
            createParticles(food.x, food.y, food.color);
            food.reset();
        }
    });

    // 与其他鱼互动
    otherFishes.forEach(fish => {
        const dist = Math.hypot(player.x - fish.x, player.y - fish.y);
        if (dist < player.radius + fish.radius) {
            if (player.radius > fish.radius) {
                // 玩家大，吃掉它
                score += 50;
                scoreEl.textContent = score;
                player.radius += 1;
                createParticles(fish.x, fish.y, fish.color);
                fish.reset();
            } else {
                // 玩家小，死掉
                gameOver();
            }
        }
    });
}

function gameOver() {
    gameActive = false;
    cancelAnimationFrame(animationId);
    gameOverScreen.classList.remove('hidden');
    finalScoreEl.textContent = score;
    
    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem('cool-fish-eater-best-score', bestScore);
        bestScoreEl.textContent = bestScore;
    }
}

function animate() {
    if (!gameActive) return;
    animationId = requestAnimationFrame(animate);
    
    ctx.fillStyle = CONFIG.colors.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 更新绘制玩家
    player.update();
    player.draw();

    // 更新绘制食物
    foods.forEach(food => {
        food.draw();
    });

    // 更新绘制其他鱼
    otherFishes.forEach(fish => {
        fish.update();
        fish.draw();
    });

    // 处理粒子
    particles.forEach((p, index) => {
        if (p.alpha <= 0) {
            particles.splice(index, 1);
        } else {
            p.update();
            p.draw();
        }
    });

    handleCollisions();
}

// 交互
window.addEventListener('mousemove', (e) => {
    if (player) {
        player.targetX = e.clientX;
        player.targetY = e.clientY;
    }
});

// 窗口大小调整
window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

startBtn.addEventListener('click', () => {
    startScreen.classList.add('hidden');
    init();
    gameActive = true;
    animate();
});

restartBtn.addEventListener('click', () => {
    gameOverScreen.classList.add('hidden');
    init();
    gameActive = true;
    animate();
});
