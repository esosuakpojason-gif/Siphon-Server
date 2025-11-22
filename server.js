// =============================
//  SIPHON AUTHORITATIVE SERVER
// =============================

const WebSocket = require("ws");
const { v4: uuid } = require("uuid");

const PORT = process.env.PORT || 8080;
const TICK_RATE = 30; // 30 simulation ticks / sec

const wss = new WebSocket.Server({ port: PORT });
console.log("Siphon server running on port", PORT);

// =============================
//   WORLD STATE
// =============================

let players = {};  // { id: {x,y,rot, hp, score, ...} }
let bullets = [];  // {x,y,dx,dy, owner}
let enemies = [];  // {x,y,hp, speed}

// Arena size
const ARENA_RADIUS = 480;

// Enemy settings
const ENEMY_SPEED = 1.2;
const ENEMY_HP = 60;

// Player settings
const PLAYER_SPEED = 4.5;
const MAX_HP = 100;

// =============================
//  CLIENT CONNECT
// =============================

wss.on("connection", (ws) => {
    const id = uuid();
    console.log("Player connected:", id);

    // Add new player to world
    players[id] = {
        id: id,
        x: 0,
        y: 0,
        rot: 0,
        hp: MAX_HP,
        score: 0,
        alive: true,
        input: { up:false, down:false, left:false, right:false }
    };

    ws.send(JSON.stringify({ type: "assign_id", id }));

    ws.on("message", (msg) => {
        try {
            const data = JSON.parse(msg);

            if (!players[id]) return;

            // Handle input
            if (data.type === "input") {
                players[id].input = data.input;
                players[id].rot = data.rot;
            }

            // Handle shooting
            if (data.type === "shoot" && players[id].alive) {
                bullets.push({
                    x: players[id].x,
                    y: players[id].y,
                    dx: Math.cos(data.rot) * 14,
                    dy: Math.sin(data.rot) * 14,
                    owner: id
                });
            }

        } catch (e) {}
    });

    ws.on("close", () => {
        delete players[id];
        console.log("Player disconnected:", id);
    });
});

// =============================
//  ENEMY WAVES
// =============================

function spawnEnemy() {
    let angle = Math.random() * Math.PI * 2;
    let dist = ARENA_RADIUS;

    enemies.push({
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        hp: ENEMY_HP
    });
}

setInterval(spawnEnemy, 3500);

// =============================
//  SERVER TICK
// =============================

setInterval(() => {

    // MOVE PLAYERS
    for (let id in players) {
        let p = players[id];
        if (!p.alive) continue;

        let dx = 0, dy = 0;

        if (p.input.up) dy -= PLAYER_SPEED;
        if (p.input.down) dy += PLAYER_SPEED;
        if (p.input.left) dx -= PLAYER_SPEED;
        if (p.input.right) dx += PLAYER_SPEED;

        // Speed clamp (anti-cheat)
        if (dx !== 0 || dy !== 0) {
            let mag = Math.sqrt(dx*dx + dy*dy);
            dx /= mag;
            dy /= mag;
            dx *= PLAYER_SPEED;
            dy *= PLAYER_SPEED;
        }

        p.x += dx;
        p.y += dy;

        // Arena bounds
        let dist = Math.sqrt(p.x*p.x + p.y*p.y);
        if (dist > ARENA_RADIUS) {
            p.x = (p.x / dist) * ARENA_RADIUS;
            p.y = (p.y / dist) * ARENA_RADIUS;
        }
    }

    // MOVE BULLETS
    bullets.forEach((b, i) => {
        b.x += b.dx;
        b.y += b.dy;

        if (Math.sqrt(b.x*b.x + b.y*b.y) > ARENA_RADIUS + 200) {
            bullets.splice(i, 1);
        }
    });

    // MOVE ENEMIES
    enemies.forEach((e, ei) => {

        // Target nearest player
        let targetId = null;
        let bestDist = Infinity;

        for (let pid in players) {
            if (!players[pid].alive) continue;
            let px = players[pid].x;
            let py = players[pid].y;
            let d = Math.hypot(px - e.x, py - e.y);
            if (d < bestDist) {
                bestDist = d;
                targetId = pid;
            }
        }

        if (targetId) {
            let p = players[targetId];
            let angle = Math.atan2(p.y - e.y, p.x - e.x);
            e.x += Math.cos(angle) * ENEMY_SPEED;
            e.y += Math.sin(angle) * ENEMY_SPEED;
        }

        // Bullet → enemy collisions
        bullets.forEach((b, bi) => {
            let d = Math.hypot(b.x - e.x, b.y - e.y);
            if (d < 60) {
                e.hp -= 20;
                bullets.splice(bi, 1);

                if (e.hp <= 0) {
                    enemies.splice(ei, 1);
                }
            }
        });

        // Enemy → player collisions
        for (let pid in players) {
            let p = players[pid];
            if (!p.alive) continue;

            let d = Math.hypot(p.x - e.x, p.y - e.y);
            if (d < 55) {
                p.hp -= 1;

                if (p.hp <= 0) {
                    p.alive = false;
                    setTimeout(() => {
                        p.x = 0;
                        p.y = 0;
                        p.hp = MAX_HP;
                        p.alive = true;
                    }, 3000);
                }
            }
        }
    });

    // BROADCAST WORLD STATE
    const snapshot = {
        type: "snapshot",
        players,
        enemies,
        bullets
    };

    const snapStr = JSON.stringify(snapshot);

    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(snapStr);
        }
    });

}, 1000 / TICK_RATE);
