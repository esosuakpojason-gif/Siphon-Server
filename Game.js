let player;
let score = 0;
let health = 100;
let level = 1;
let bossSpawned = false;

function startGame() {
    document.getElementById("menu").classList.add("hidden");
    document.getElementById("gameUI").classList.remove("hidden");

    player = document.getElementById("player");

    score = 0;
    health = 100;
    level = 1;
    bossSpawned = false;

    document.addEventListener("keydown", handleMovement);

    enemyInterval = setInterval(spawnEnemy, 700);
    gameLoop = setInterval(updateGame, 50);
}

function handleMovement(e) {
    const left = parseInt(player.style.left);

    if (e.key === "ArrowLeft" && left > 0) {
        player.style.left = (left - 40) + "px";
    }
    if (e.key === "ArrowRight" && left < window.innerWidth - 70) {
        player.style.left = (left + 40) + "px";
    }
    if (e.key === " ") {
        shoot();
    }
}

function shoot() {
    let bullet = document.createElement("div");
    bullet.classList.add("bullet");

    bullet.style.left = (parseInt(player.style.left) + 33) + "px";
    bullet.style.bottom = "80px";

    document.body.appendChild(bullet);

    let interval = setInterval(() => {
        bullet.style.bottom = (parseInt(bullet.style.bottom) + 15) + "px";

        document.querySelectorAll(".enemy, .boss").forEach(enemy => {
            let er = enemy.getBoundingClientRect();
            let br = bullet.getBoundingClientRect();

            if (!(br.right < er.left ||
                br.left > er.right ||
                br.bottom < er.top ||
                br.top > er.bottom)) {

                let hp = parseInt(enemy.dataset.hp);
                hp--;

                if (hp <= 0) {
                    enemy.remove();
                    score += 10;
                    document.getElementById("score").textContent = "Score: " + score;

                    if (score >= 100 && !bossSpawned) spawnBoss();
                } else {
                    enemy.dataset.hp = hp;
                }

                bullet.remove();
                clearInterval(interval);
            }
        });

        if (parseInt(bullet.style.bottom) > window.innerHeight) {
            bullet.remove();
            clearInterval(interval);
        }
    }, 20);
}

function spawnEnemy() {
    let enemy = document.createElement("div");
    enemy.classList.add("enemy");
    enemy.dataset.hp = "1";

    enemy.style.left = Math.random() * (window.innerWidth - 40) + "px";
    enemy.style.top = "0px";

    document.body.appendChild(enemy);

    let fall = setInterval(() => {
        enemy.style.top = (parseInt(enemy.style.top) + 5) + "px";

        if (parseInt(enemy.style.top) > window.innerHeight - 100) {
            takeDamage(10);
            enemy.remove();
            clearInterval(fall);
        }
    }, 50);
}

function spawnBoss() {
    bossSpawned = true;

    let boss = document.createElement("div");
    boss.classList.add("boss");
    boss.dataset.hp = "20";

    boss.style.left = (window.innerWidth / 2 - 60) + "px";
    boss.style.top = "0px";

    document.body.appendChild(boss);

    let fall = setInterval(() => {
        boss.style.top = (parseInt(boss.style.top) + 3) + "px";

        if (parseInt(boss.style.top) > window.innerHeight - 300) {
            winGame();
            boss.remove();
            clearInterval(fall);
        }
    }, 50);
}

function updateGame() {
    if (health <= 0) {
        gameOver();
    }
}

function takeDamage(amount) {
    health -= amount;
    document.getElementById("health").textContent = "Health: " + health;
}

function gameOver() {
    clearInterval(enemyInterval);
    clearInterval(gameLoop);

    document.getElementById("gameOver").classList.remove("hidden");
    document.getElementById("finalScore").textContent = "Score: " + score;
}

function winGame() {
    clearInterval(enemyInterval);
    clearInterval(gameLoop);

    document.getElementById("winScreen").classList.remove("hidden");
    document.getElementById("winScore").textContent = "Final Score: " + score;
}

function restart() {
    location.reload();
}
