(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const screens = { start: $('#startScreen'), game: $('#gameScreen'), end: $('#endScreen') };
  const canvas = $('#gameCanvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const W = canvas.width, H = canvas.height, GROUND = 430;
  const COLORS = { ink:'#291b35', cream:'#fff2cd', orange:'#e95324', gold:'#f5b72e', teal:'#137b73', purple:'#6d356d', sky:'#64b7bf' };
  const zones = ['CALLES DE CUSCO', 'SACSAYHUAMÁN', 'MERCADO DE SAN PEDRO', 'VALLE SAGRADO', 'CAMINO A MACHU PICCHU'];
  const sprites = {
    llama: { src:'assets/killa-sprites.png', image:new Image(), ready:false, frames:[
      {x:45,y:180,w:285,h:370},{x:350,y:190,w:350,h:370},{x:720,y:195,w:315,h:360},
      {x:1080,y:160,w:305,h:350},{x:1390,y:190,w:300,h:370},{x:1840,y:170,w:285,h:390}
    ]},
    cuy: { src:'assets/inti-cuy-sprites.png', image:new Image(), ready:false, frames:[
      {x:40,y:210,w:280,h:305},{x:370,y:215,w:325,h:300},{x:715,y:220,w:325,h:295},
      {x:1055,y:205,w:365,h:285},{x:1450,y:205,w:270,h:310},{x:1880,y:185,w:260,h:330}
    ]},
    capybara: { src:'assets/sumaq-capybara-sprites.png', image:new Image(), ready:false, frames:[
      {x:40,y:250,w:285,h:275},{x:365,y:250,w:330,h:275},{x:730,y:250,w:300,h:275},
      {x:1070,y:200,w:340,h:325},{x:1420,y:250,w:315,h:275},{x:1880,y:210,w:265,h:315}
    ]}
  };
  const state = {
    running: false, paused: false, started: false, sound: true, pet:'llama',
    score: 0, distance: 0, items: 0, dodged: 0, speed: 3.6, time: 0,
    best: Number(localStorage.getItem('llamaEnRutaBest') || 0), spawnTimer: 0, collectTimer: 0,
    ammo: 0, maxAmmo: 10, fireLevel: 0, guardiansDefeated: 0, powerUnlocked: false, powerHint: 0, fireUpgradeHint: 0, ammoRefillTimer: 120, attackAnim: 0, duelLives: 3, invulnerable: 0, defeated: 0, nextBossDistance: 350, nextPowerPickupDistance: 120, bossIntro: 0,
    obstacles: [], collectibles: [], platforms: [], projectiles: [], enemyShots: [], particles: [], scenery: [], keys: {}, lastTime: 0
  };
  const player = { x: 155, targetX:155, y: GROUND - 91, w: 88, h: 91, vy: 0, grounded: true, ducking: false, blink: 0, prevBottom: GROUND };

  Object.values(sprites).forEach(sprite => {
    sprite.image.onload = () => { sprite.ready = true; if (!state.running) draw(); };
    sprite.image.src = sprite.src;
  });

  document.querySelectorAll('.choice-card[data-pet]').forEach(card => card.addEventListener('click', () => {
    document.querySelectorAll('.choice-card[data-pet]').forEach(c => { c.classList.remove('selected'); c.querySelector('i').textContent=''; });
    card.classList.add('selected'); card.querySelector('i').textContent='✓'; state.pet=card.dataset.pet; beep(420,.06);
  }));

  function switchScreen(name) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[name].classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function beep(freq = 440, duration = .08, type = 'square', volume = .035) {
    if (!state.sound) return;
    try {
      const audio = beep.audio || (beep.audio = new (window.AudioContext || window.webkitAudioContext)());
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = type; osc.frequency.value = freq; gain.gain.value = volume;
      gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
      osc.connect(gain); gain.connect(audio.destination); osc.start(); osc.stop(audio.currentTime + duration);
    } catch (_) {}
  }

  $('#soundButton').addEventListener('click', () => { state.sound = !state.sound; $('#soundButton').classList.toggle('muted', !state.sound); beep(520); });
  $('#startButton').addEventListener('click', startGame);
  $('#replayButton').addEventListener('click', startGame);
  $('#homeButton').addEventListener('click', () => switchScreen('start'));
  $('.brand').addEventListener('click', e => { e.preventDefault(); stopGame(); switchScreen('start'); });
  $('#pauseButton').addEventListener('click', togglePause);
  $('#jumpButton').addEventListener('pointerdown', jump);
  $('#powerButton').addEventListener('pointerdown', shootPower);
  canvas.addEventListener('pointerdown', jump);
  $('#duckButton').addEventListener('pointerdown', () => setDuck(true));
  $('#duckButton').addEventListener('pointerup', () => setDuck(false));
  $('#duckButton').addEventListener('pointercancel', () => setDuck(false));

  window.addEventListener('keydown', e => {
    if (['Space','ArrowUp','ArrowDown'].includes(e.code)) e.preventDefault();
    state.keys[e.code] = true;
    if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) jump();
    if ((e.code === 'KeyX' || e.code === 'KeyF') && !e.repeat) shootPower();
    if (e.code === 'ArrowDown' || e.code === 'KeyS') setDuck(true);
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  });
  window.addEventListener('keyup', e => { state.keys[e.code] = false; if (e.code === 'ArrowDown' || e.code === 'KeyS') setDuck(false); });

  function resetGame() {
    Object.assign(state, { running: false, paused: false, started: false, score: 0, distance: 0, items: 0, dodged: 0, speed: 3.6, time: 0, spawnTimer: 700, collectTimer: 180, ammo: 0, maxAmmo: 10, fireLevel: 0, guardiansDefeated: 0, powerUnlocked: false, powerHint: 0, fireUpgradeHint: 0, ammoRefillTimer: 120, attackAnim: 0, duelLives: 3, invulnerable: 0, defeated: 0, nextBossDistance: 350, nextPowerPickupDistance: 120, bossIntro: 0, obstacles: [], collectibles: [], platforms: [], projectiles: [], enemyShots: [], particles: [], scenery: [], lastTime: performance.now() });
    Object.assign(player, { x:155, targetX:155, y: GROUND - 91, vy: 0, grounded: true, ducking: false, prevBottom: GROUND });
    for (let i = 0; i < 9; i++) state.scenery.push({ x: i * 150 + Math.random()*80, type: i % 4, scale: .65 + Math.random()*.5 });
    updateHud();
  }

  function startGame() {
    resetGame(); switchScreen('game'); draw();
    let n = 3; $('#countdown').textContent = n; beep(330, .1);
    const timer = setInterval(() => {
      n--;
      if (n > 0) { $('#countdown').textContent = n; beep(330 + (3-n)*80, .1); }
      else if (n === 0) { $('#countdown').textContent = '¡YA!'; beep(700, .2); }
      else { clearInterval(timer); $('#countdown').textContent = ''; state.running = true; state.started = true; state.lastTime = performance.now(); requestAnimationFrame(loop); }
    }, 620);
  }

  function stopGame() { state.running = false; state.started = false; }
  function togglePause() {
    if (!state.started) return;
    state.paused = !state.paused; $('#pauseButton').textContent = state.paused ? '▶' : 'Ⅱ';
    $('#countdown').textContent = state.paused ? 'PAUSA' : '';
    if (!state.paused) { state.lastTime = performance.now(); requestAnimationFrame(loop); }
  }
  function jump() {
    if (!state.running || state.paused || !player.grounded) return;
    player.vy = -16.2; player.grounded = false; player.ducking = false; beep(500, .09);
    burst(player.x + 35, player.y + player.h, '#e7cf99', 5);
  }
  function setDuck(on) {
    if (!state.running || !player.grounded) return;
    const feet = player.y + player.h;
    player.ducking = on;
    player.h = on ? 58 : 91;
    player.y = feet - player.h;
  }

  function shootPower() {
    if (!state.running || state.paused) return;
    if (!state.powerUnlocked) {
      state.powerHint = 110; beep(125, .09, 'square', .022); return;
    }
    if (state.attackAnim > 0) return;
    if (state.ammo <= 0) {
      state.powerHint = 90; beep(125, .07, 'square', .018);
      return;
    }
    state.ammo--;
    state.attackAnim = 24;
    const level=state.fireLevel, size=22+(level-1)*5;
    state.projectiles.push({ x:player.x+82, y:player.y+38-(size-22)/2, w:28+(level-1)*7, h:size, vx:13+level*.8, damage:level, level, life:100, dead:false });
    beep(420, .06, 'sawtooth', .04);
    setTimeout(() => beep(760, .11, 'square', .035), 45);
    burst(player.x + 91, player.y + 34, COLORS.gold, 7);
  }

  function loop(now) {
    if (!state.running || state.paused) return;
    const dt = Math.min((now - state.lastTime) / 16.667, 2); state.lastTime = now;
    update(dt); draw(); requestAnimationFrame(loop);
  }

  function update(dt) {
    state.time += dt;
    const difficulty = Math.min(1, state.distance / 1600);
    state.speed = Math.min(11.8, 3.6 + state.time / 1200);
    state.distance += state.speed * dt * .055;
    state.score = Math.floor(state.distance * 8 + state.items * 100 + state.dodged * 35 + state.defeated * 80);
    state.powerHint = Math.max(0, state.powerHint - dt);
    state.fireUpgradeHint = Math.max(0, state.fireUpgradeHint - dt);
    state.attackAnim = Math.max(0, state.attackAnim - dt);
    state.bossIntro = Math.max(0, state.bossIntro - dt);
    state.invulnerable = Math.max(0, state.invulnerable - dt);
    player.x += (player.targetX - player.x) * Math.min(1, .08 * dt);
    player.prevBottom = player.y + player.h;
    player.vy += .62 * dt; player.y += player.vy * dt;
    const targetH = player.ducking ? 58 : 91;
    if (player.y + targetH >= GROUND) { player.y = GROUND - targetH; player.vy = 0; player.grounded = true; player.h = targetH; }
    else { player.h = targetH; player.grounded = false; }

    const guardian = state.obstacles.find(o => o.kind === 'giant' && !o.dead);
    if (!guardian) {
      state.spawnTimer -= state.speed * dt;
      if (state.spawnTimer <= 0) {
        spawnObstacle();
        // Los obstáculos empiezan muy separados y se acercan gradualmente.
        state.spawnTimer = 650 - difficulty * 300 + Math.random() * (220 - difficulty * 60);
      }
    }
    state.collectTimer -= state.speed * dt;
    if (state.collectTimer <= 0) { spawnCollectible(); state.collectTimer = 300 + Math.random()*260; }

    if (!state.powerUnlocked && state.distance >= state.nextPowerPickupDistance && !state.platforms.length) spawnPowerPlatform();
    if (state.powerUnlocked && state.distance >= state.nextBossDistance && !state.obstacles.some(o => !o.dead)) spawnBoss();
    if (guardian && state.ammo <= 2 && !state.platforms.some(p => p.hasAmmo)) {
      state.ammoRefillTimer -= dt;
      if (state.ammoRefillTimer <= 0 && !state.platforms.length) spawnAmmoPlatform();
    } else if (!guardian || state.ammo > 2) state.ammoRefillTimer = 120;

    state.scenery.forEach(s => { s.x -= state.speed * dt * .28; if (s.x < -100) { s.x = W + Math.random()*180; s.type = Math.floor(Math.random()*4); } });
    state.platforms.forEach(p => { p.x -= state.speed * dt; });
    state.obstacles.forEach(o => {
      if (o.kind === 'giant') o.x = Math.max(o.targetX, o.x - state.speed * dt * .72);
      else o.x -= state.speed * dt;
      if (o.kind === 'giant' && !o.dead) {
        o.attackFlash = Math.max(0, (o.attackFlash || 0) - dt);
        if (o.pendingShot) {
          o.pendingShot.delay -= dt;
          if (o.pendingShot.delay <= 0) launchBossSpit(o, difficulty);
        } else if (o.x <= o.targetX + 3) {
          o.shootTimer -= dt;
          if (o.shootTimer <= 0) {
            o.attackCount++;
            o.pendingShot = { delay:30, low:o.attackCount%2===0 };
            o.attackFlash = 42;
            o.shootTimer = Math.max(70, 128 - difficulty * 38);
            beep(260,.16,'sawtooth',.035);
          }
        }
      }
      if (o.kind !== 'giant' && !o.passed && o.x + o.w < player.x) { o.passed = true; state.dodged++; beep(250, .035, 'square', .012); }
    });
    state.collectibles.forEach(c => { c.x -= state.speed * dt; c.spin += .18*dt; });
    state.projectiles.forEach(p => { p.x += p.vx * dt; p.life -= dt; });
    state.enemyShots.forEach(p => { p.x += p.vx * dt; p.age += dt; p.y = p.baseY + Math.sin(p.age*.2)*5; p.life -= dt; });
    state.particles.forEach(p => { p.x += p.vx*dt; p.y += p.vy*dt; p.vy += .12*dt; p.life -= dt; });
    checkPlatformLanding();
    checkCollisions();
    state.obstacles = state.obstacles.filter(o => (o.kind === 'giant' || o.x > -180) && !o.dead);
    state.collectibles = state.collectibles.filter(c => c.x > -50 && !c.got);
    const missedPower = !state.powerUnlocked && state.platforms.some(p => p.x + p.w < -20 && p.hasPower);
    state.platforms = state.platforms.filter(p => p.x + p.w > -20);
    if (missedPower) state.nextPowerPickupDistance = state.distance + 90;
    state.projectiles = state.projectiles.filter(p => p.x < W+80 && p.life > 0 && !p.dead);
    state.enemyShots = state.enemyShots.filter(p => p.x > -50 && p.life > 0 && !p.dead);
    state.particles = state.particles.filter(p => p.life > 0);
    updateHud();
  }

  function spawnObstacle() {
    // Durante los primeros metros solo aparecen obstáculos bajos y legibles.
    const easy = [
      { kind:'rock', w:55, h:43, y:GROUND-43 },
      { kind:'cart', w:78, h:59, y:GROUND-59 }
    ];
    const advanced = [
      { kind:'wall', w:58, h:74, y:GROUND-74 },
      { kind:'alpaca', w:65, h:75, y:GROUND-75 },
      { kind:'sign', w:45, h:84, y:GROUND-84 }
    ];
    const types = state.distance < 250 ? easy : easy.concat(advanced);
    const o = { ...types[Math.floor(Math.random()*types.length)], x: W + 40, passed:false };
    state.obstacles.push(o);
  }
  function spawnCollectible() {
    const type = ['sun','coca','corn','textile','pot'][Math.floor(Math.random()*5)];
    const high = Math.random() < .52;
    const count = Math.random() < .25 ? 3 : 1;
    for (let i=0;i<count;i++) state.collectibles.push({ x: W + 30 + i*48, y: high ? GROUND-135 : GROUND-62, w:30, h:30, type, spin:i, got:false });
  }

  function spawnPowerPlatform() {
    state.platforms.push({ x:W+30, y:GROUND-155, w:155, h:24, hasPower:true });
    state.nextPowerPickupDistance = Infinity;
    state.powerHint = 300;
    beep(620,.08,'square',.025); setTimeout(()=>beep(820,.1,'square',.025),90);
  }

  function spawnAmmoPlatform() {
    state.platforms.push({ x:W+30, y:GROUND-165, w:155, h:24, hasAmmo:true });
    state.ammoRefillTimer = 150;
    state.powerHint = 220;
    beep(470,.07,'square',.025); setTimeout(()=>beep(650,.08,'square',.025),75);
  }

  function checkPlatformLanding() {
    if (player.vy < 0) return;
    for (const p of state.platforms) {
      const overlaps = player.x + player.w - 10 > p.x && player.x + 10 < p.x + p.w;
      if (overlaps && player.prevBottom <= p.y + 12 && player.y + player.h >= p.y) {
        player.y = p.y - player.h; player.vy = 0; player.grounded = true;
        break;
      }
    }
  }

  function spawnBoss() {
    const hp = Math.min(18, 6 + state.guardiansDefeated * 4);
    state.obstacles.push({ kind:'giant', x:W-150, targetX:W-310, y:GROUND-152, w:146, h:152, hp, maxHp:hp, shootTimer:40, attackFlash:0, attackCount:0, pendingShot:null, passed:false, dead:false });
    state.duelLives = 3; state.invulnerable = 0; player.targetX = 72;
    state.nextBossDistance += Math.max(650, 950 - state.distance * .06);
    state.spawnTimer = Math.max(state.spawnTimer, 520);
    state.bossIntro = 180;
    beep(115, .26, 'sawtooth', .05); setTimeout(()=>beep(92,.3,'square',.04),150);
  }

  function launchBossSpit(o, difficulty) {
    const lowShot=o.pendingShot.low, spitY=lowShot?GROUND-38:GROUND-82;
    o.pendingShot=null;
    state.enemyShots.push({ x:o.x+4, y:spitY, baseY:spitY, age:0, lane:lowShot?'low':'high', w:34, h:23, vx:-(4.25+difficulty*2.1), life:190, dead:false });
    beep(185,.1,'sawtooth',.05);setTimeout(()=>beep(92,.15,'sawtooth',.04),70);
  }

  function rects(a,b,pad=8) { return a.x+pad < b.x+b.w-pad && a.x+a.w-pad > b.x+pad && a.y+pad < b.y+b.h-pad && a.y+a.h-pad > b.y+pad; }
  function checkCollisions() {
    const box = { x:player.x+8, y:player.y+5, w:player.w-15, h:player.h-5 };
    for (const p of state.platforms) if (p.hasPower || p.hasAmmo) {
      const pickup = { x:p.x+p.w/2-19, y:p.y-47, w:38, h:38 };
      if (rects(box,pickup,1)) p.hasPower ? unlockPower(p, pickup) : collectAmmo(p, pickup);
    }
    for (const p of state.projectiles) for (const o of state.obstacles) {
      if (!p.dead && !o.dead && rects(p,o,1)) { p.dead = true; damageObstacle(o, p.damage || 1, p.x, p.y); }
    }
    for (const shot of state.enemyShots) if (!shot.dead && rects(box,shot,3)) {
      shot.dead = true;
      if (state.invulnerable <= 0) {
        state.duelLives--; state.invulnerable = 85;
        burst(player.x+player.w/2,player.y+player.h/2,COLORS.orange,16);
        beep(105,.22,'sawtooth',.05);
        if (state.duelLives <= 0) return gameOver();
      }
    }
    for (const o of state.obstacles) if (!o.dead && rects(box,o,7)) {
      const landedOnTop = player.vy > 0 && player.prevBottom <= o.y + 18 && box.y + box.h >= o.y;
      if (landedOnTop) {
        player.y = o.y - player.h; player.vy = -10.5; player.grounded = false;
        damageObstacle(o, o.kind === 'giant' ? 1 : 99, player.x + player.w, o.y);
        beep(190, .08, 'square', .05); setTimeout(()=>beep(285,.07,'square',.03),55);
      } else return gameOver();
    }
    for (const c of state.collectibles) if (!c.got && rects(box,c,2)) {
      c.got = true; state.items++;
      if (c.type === 'sun' && state.powerUnlocked) state.ammo = Math.min(state.maxAmmo, state.ammo + 1);
      burst(c.x+15,c.y+15,COLORS.gold,10); beep(820,.07); setTimeout(()=>beep(1080,.08),55);
    }
  }

  function unlockPower(platform, pickup) {
    platform.hasPower = false; state.powerUnlocked = true; state.fireLevel = 1; state.ammo = state.maxAmmo; state.powerHint = 170;
    burst(pickup.x+19,pickup.y+19,COLORS.gold,24);
    beep(620,.12,'square',.045);setTimeout(()=>beep(840,.12,'square',.04),90);setTimeout(()=>beep(1120,.18,'square',.035),180);
  }

  function collectAmmo(platform, pickup) {
    platform.hasAmmo = false; state.ammo = state.maxAmmo; state.powerHint = 150;
    burst(pickup.x+19,pickup.y+19,COLORS.gold,18);
    beep(520,.08,'square',.04);setTimeout(()=>beep(760,.13,'square',.035),80);
  }

  function damageObstacle(o, amount, x, y) {
    o.hp = (o.hp ?? 1) - amount;
    burst(x, y, o.kind === 'giant' ? COLORS.orange : COLORS.gold, o.kind === 'giant' ? 12 : 8);
    if (o.hp <= 0) {
      o.dead = true; o.passed = true; state.defeated++;
      beep(o.kind === 'giant' ? 90 : 310, o.kind === 'giant' ? .32 : .11, 'sawtooth', .045);
      if (o.kind === 'giant') {
        state.guardiansDefeated++; state.fireLevel=Math.min(4,state.fireLevel+1); state.fireUpgradeHint=220;
        state.ammo=Math.min(state.maxAmmo,state.ammo+3);state.enemyShots.length=0;player.targetX=155;burst(o.x+o.w/2,o.y+o.h/2,COLORS.gold,28);
      }
    } else {
      beep(235, .07, 'square', .032);
    }
  }

  function gameOver() {
    if (!state.running) return; state.running = false; beep(100,.32,'sawtooth',.05);
    const isRecord = state.score > state.best;
    if (isRecord) { state.best = state.score; localStorage.setItem('llamaEnRutaBest', String(state.best)); }
    setTimeout(() => {
      $('#finalScore').textContent = pad(state.score); $('#finalBest').textContent = pad(state.best);
      $('#distanceStat').textContent = `${Math.floor(state.distance)} m`; $('#itemsStat').textContent = state.items; $('#dodgeStat').textContent = state.dodged + state.defeated;
      $('#newRecord').classList.toggle('hidden', !isRecord); switchScreen('end');
    }, 650);
  }

  function updateHud() {
    $('#scoreValue').textContent = pad(state.score); $('#bestValue').textContent = pad(state.best);
    $('#speedFill').style.width = `${Math.min(100, ((state.speed-3.6)/8.2)*100 + 8)}%`;
    $('#powerFill').style.width = `${(state.ammo/state.maxAmmo)*100}%`;
    $('#ammoValue').textContent = `${state.ammo}/${state.maxAmmo}`;
    $('#powerIcon').textContent = state.powerUnlocked ? `🔥${state.fireLevel}` : '🔒';
    $('#powerButton').classList.toggle('locked', !state.powerUnlocked);
    const bossActive = state.obstacles.some(o => o.kind === 'giant' && !o.dead);
    $('#duelLives').classList.toggle('active', bossActive);
    $('#duelLives').textContent = `${'♥ '.repeat(state.duelLives)}${'♡ '.repeat(Math.max(0,3-state.duelLives))}`.trim();
    $('#zoneName').textContent = bossActive ? '⚠ LLAMA GUARDIÁN ⚠' : state.distance < 120 ? 'CALENTANDO · PASEO TRANQUILO' : zones[Math.floor(state.distance/350) % zones.length];
  }
  function pad(n) { return String(Math.floor(n)).padStart(5,'0'); }
  function burst(x,y,color,count) { for(let i=0;i<count;i++) state.particles.push({x,y,vx:(Math.random()-.5)*5,vy:-Math.random()*5,life:20+Math.random()*18,color,size:3+Math.random()*5}); }

  function px(x,y,w,h,color) { ctx.fillStyle=color; ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h)); }
  function draw() {
    drawSky(); drawBackground(); drawGround(); drawPlatforms(); drawCollectibles(); drawObstacles(); drawProjectiles(); drawPlayer(); drawParticles(); drawBossIntro(); drawPowerHint(); drawDuelHearts();
  }
  function drawSky() {
    const duel=state.obstacles.some(o=>o.kind==='giant'&&!o.dead);
    ctx.fillStyle = duel?'#554568':COLORS.sky; ctx.fillRect(0,0,W,H);
    ctx.fillStyle=duel?'#e95324':'#f8dc6d'; ctx.beginPath(); ctx.arc(765,105,57,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#ffffffa0';
    [[90,90],[380,65],[610,165]].forEach(([x,y])=>{ px(x,y,85,12,'#dff1e0'); px(x+18,y-10,42,12,'#dff1e0'); px(x+30,y-18,24,9,'#dff1e0'); });
    const shift = -(state.distance*1.4)%W;
    ctx.fillStyle='#8a5974'; ctx.beginPath(); ctx.moveTo(shift-100,330); for(let x=-100;x<W*2;x+=130) ctx.lineTo(shift+x,175+(x%260?55:0)); ctx.lineTo(W*2,400); ctx.lineTo(-100,400); ctx.fill();
    ctx.fillStyle='#554568'; ctx.beginPath(); ctx.moveTo(-100,355); for(let x=-100;x<W+200;x+=180) ctx.lineTo(x,235+(x%360?55:0)); ctx.lineTo(W+200,410); ctx.lineTo(-100,410); ctx.fill();
    px(0,345,W,90,'#4d806c');
  }
  function drawBackground() {
    state.scenery.forEach(s => {
      const y=350, x=s.x, sc=s.scale;
      if(s.type===0){ px(x,y-65*sc,45*sc,65*sc,'#b77a43'); px(x-10*sc,y-76*sc,65*sc,18*sc,'#6d356d'); px(x+7*sc,y-37*sc,12*sc,37*sc,'#291b35'); px(x+27*sc,y-28*sc,11*sc,11*sc,'#f5b72e'); }
      if(s.type===1){ px(x+17*sc,y-70*sc,9*sc,70*sc,'#5d3b2e'); px(x-4*sc,y-88*sc,52*sc,35*sc,'#27735f'); px(x+7*sc,y-110*sc,32*sc,38*sc,'#35896b'); }
      if(s.type===2){ px(x,y-39*sc,75*sc,39*sc,'#847259'); for(let i=0;i<4;i++) px(x+i*20*sc,y-(39+(i%2)*9)*sc,17*sc,13*sc,'#a08b6c'); }
      if(s.type===3){ px(x,y-64*sc,78*sc,64*sc,'#d68b3d'); px(x-7*sc,y-73*sc,92*sc,14*sc,'#e95324'); px(x+12*sc,y-46*sc,8*sc,46*sc,'#291b35'); px(x+54*sc,y-46*sc,8*sc,46*sc,'#291b35'); }
    });
  }
  function drawGround() {
    px(0,GROUND,W,H-GROUND,'#bc8750'); px(0,GROUND, W,9,'#291b35'); px(0,GROUND+9,W,22,'#e4bc72');
    const offset = -(state.distance*18)%80;
    for(let x=offset-80;x<W;x+=80){ px(x,GROUND+39,55,8,'#8b5a3f'); px(x+45,GROUND+74,64,7,'#956448'); }
    px(0,H-18,W,18,'#6d356d');
  }
  function drawPlatforms() {
    state.platforms.forEach(p => {
      // Nube sólida: funciona como plataforma y conserva el lenguaje pixel art.
      px(p.x+8,p.y-2,p.w-16,25,COLORS.ink);
      px(p.x+14,p.y-8,p.w-28,24,'#dcebdc');
      ctx.fillStyle='#f7f3d8';
      [[25,-8,24],[55,-18,31],[92,-13,27],[124,-5,21]].forEach(([ox,oy,r])=>{ctx.beginPath();ctx.arc(p.x+ox,p.y+oy,r,0,Math.PI*2);ctx.fill();});
      px(p.x+13,p.y-4,p.w-26,10,'#f7f3d8');px(p.x+18,p.y+8,p.w-36,7,'#b8d6cf');
      if (p.hasPower || p.hasAmmo) {
        const cx=p.x+p.w/2, cy=p.y-28, pulse=18+Math.sin(state.time*.17)*3;
        ctx.fillStyle='#fff2a355';ctx.beginPath();ctx.arc(cx,cy,pulse+9,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.fillStyle=p.hasAmmo?'#ffcf40':COLORS.gold;ctx.beginPath();ctx.arc(cx,cy,pulse,0,Math.PI*2);ctx.fill();ctx.stroke();
        px(cx-5,cy-11,10,22,COLORS.orange);px(cx-11,cy-5,22,10,COLORS.orange);px(cx-4,cy-4,8,8,'#fff2a3');
        ctx.fillStyle=COLORS.ink;ctx.font='16px "Jersey 10"';ctx.textAlign='center';ctx.fillText(p.hasAmmo?'RECARGA ×10':'FUEGO ANDINO',cx,p.y-61);
      }
    });
  }
  function drawPlayer() {
    const x=player.x, y=player.y, bob=player.grounded?Math.sin(state.time*.28)*2:0;
    ctx.save(); ctx.translate(0,bob);
    if (state.invulnerable>0 && Math.floor(state.invulnerable/5)%2===0) ctx.globalAlpha=.28;
    if (sprites[state.pet].ready) {
      let frame = Math.floor(state.time / 8) % 2 ? 1 : 2;
      if (!player.grounded) frame = 3;
      if (state.attackAnim > 0) frame = 4;
      const render = {
        llama: player.ducking ? {x:x-5,y:y-42,w:108,h:105} : {x:x-15,y:y-43,w:125,h:145},
        cuy: player.ducking ? {x:x-10,y:y-10,w:116,h:75} : {x:x-18,y:y,w:130,h:101},
        capybara: player.ducking ? {x:x-13,y:y-14,w:124,h:80} : {x:x-22,y:y-4,w:140,h:106}
      }[state.pet];
      drawSpriteFrame(state.pet, player.ducking?0:frame, render.x, render.y, render.w, render.h);
    } else {
      const ly = y + (player.ducking?8:0), lx=x+21;
      px(lx+17,ly+15,31,51,'#ead4a5'); px(lx+13,ly+2,42,34,'#ead4a5'); px(lx+11,ly-8,10,19,'#9a6248'); px(lx+45,ly-8,10,19,'#9a6248');
      px(lx+20,ly+7,5,5,COLORS.ink); px(lx+44,ly+7,5,5,COLORS.ink); px(lx+29,ly+20,17,5,'#c58467');
      px(lx+8,ly+45,54,28,'#ead4a5'); px(lx+13,ly+41,45,22,COLORS.purple); px(lx+16,ly+45,10,16,COLORS.gold); px(lx+31,ly+45,9,16,COLORS.orange); px(lx+45,ly+45,9,16,COLORS.teal);
      px(lx+11,ly+67,12,12,'#d09a6b'); px(lx+48,ly+67,12,12,'#d09a6b');
    }
    ctx.restore();
  }
  function drawSpriteFrame(pet,frame,x,y,w,h,mirror=false) {
    const sprite=sprites[pet];
    if (!sprite?.ready) return;
    const source = sprite.frames[frame] || sprite.frames[0];
    ctx.save();
    if (mirror) { ctx.translate(x+w,y); ctx.scale(-1,1); x=0; y=0; }
    ctx.drawImage(sprite.image, source.x, source.y, source.w, source.h, x, y, w, h);
    ctx.restore();
  }
  function wheel(x,y,r=13){ctx.fillStyle=COLORS.ink;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.fillStyle=COLORS.cream;ctx.beginPath();ctx.arc(x,y,r*.38,0,Math.PI*2);ctx.fill();}
  function drawObstacles() { state.obstacles.forEach(o => {
    const x=o.x,y=o.y;
    if(o.kind==='rock'){px(x+7,y,38,9,'#887b75');px(x,y+9,55,34,'#645b61');px(x+14,y+13,13,7,'#aaa09a');}
    if(o.kind==='wall'){px(x,y,58,74,'#776e62');for(let r=0;r<4;r++)for(let c=0;c<3;c++)px(x+c*20+(r%2?9:0),y+r*19,17,15,r%2?'#918574':'#6c655d');}
    if(o.kind==='cart'){px(x+5,y+9,68,35,'#8b4d30');px(x,y,78,12,'#e2b14a');wheel(x+18,y+53,12);wheel(x+62,y+53,12);}
    if(o.kind==='alpaca'){px(x+7,y+32,48,37,'#f4e7ca');px(x+40,y+8,18,46,'#f4e7ca');px(x+39,y,26,21,'#e5d3aa');px(x+46,y+5,4,4,COLORS.ink);px(x+13,y+65,9,10,'#765c4c');px(x+43,y+65,9,10,'#765c4c');}
    if(o.kind==='sign'){px(x+19,y+29,8,55,'#633d2d');px(x,y,45,34,COLORS.orange);px(x+5,y+6,35,21,COLORS.gold);px(x+10,y+13,25,5,COLORS.ink);}
    if(o.kind==='giant'){
      ctx.fillStyle='#291b3566';ctx.beginPath();ctx.arc(x+o.w/2,y+o.h/2,90+Math.sin(state.time*.12)*5,0,Math.PI*2);ctx.fill();
      const bossFrame=o.attackFlash>0?4:(Math.floor(state.time/9)%2?1:2);
      ctx.save();ctx.filter='brightness(.3) contrast(1.65) saturate(.45)';drawSpriteFrame('llama',bossFrame,x-20,y-26,188,188,true);ctx.restore();
      // Cejas, ojo rojo y cuernos hacen al guardián fácil de reconocer.
      px(x+38,y+35,18,6,COLORS.ink);px(x+42,y+43,8,8,'#ff3b30');
      px(x+48,y+2,9,25,COLORS.purple);px(x+70,y+7,9,25,COLORS.purple);
      px(x+8,y-17,o.w-16,12,COLORS.ink);px(x+12,y-13,(o.w-24)*(o.hp/o.maxHp),5,COLORS.orange);
      ctx.fillStyle=COLORS.cream;ctx.font='15px "Jersey 10"';ctx.textAlign='center';ctx.fillText('LLAMA GUARDIÁN',x+o.w/2,y-23);
    }
  });}
  function drawProjectiles() {
    state.projectiles.forEach(p => {
      const radius=11+(p.level-1)*3, cx=p.x+p.w/2, cy=p.y+p.h/2;
      px(p.x-18-(p.level-1)*5,cy-3,22+(p.level-1)*7,6,'#fff2cd99');px(p.x-7,cy-7,15,14,COLORS.orange);
      ctx.fillStyle=p.level>=3?'#ff7b24':COLORS.gold;ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fff2a3';ctx.beginPath();ctx.arc(cx-3,cy-3,Math.max(4,radius-6),0,Math.PI*2);ctx.fill();
    });
    state.enemyShots.forEach(p => {
      px(p.x+24,p.y+8,18,6,'#d7ff7a99');px(p.x+17,p.y+4,12,14,'#79b83b');
      ctx.fillStyle='#b9ed58';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x+10,p.y+11,10,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#e7ff9c';ctx.beginPath();ctx.arc(p.x+6,p.y+7,3,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.arc(p.x+28,p.y-2,4,0,Math.PI*2);ctx.fill();
    });
  }
  function drawBossIntro() {
    if (state.bossIntro <= 0) return;
    const alpha=Math.min(1,state.bossIntro/25);ctx.globalAlpha=alpha;
    px(W/2-205,68,410,58,COLORS.ink);px(W/2-198,75,396,44,COLORS.orange);
    ctx.fillStyle=COLORS.cream;ctx.font='24px "Jersey 10"';ctx.textAlign='center';ctx.fillText('♥♥♥ DUELO ANDINO · OBSERVA, ESQUIVA Y DISPARA',W/2,106);ctx.globalAlpha=1;
  }
  function drawPowerHint() {
    if ((state.powerHint <= 0 && state.fireUpgradeHint <= 0) || state.bossIntro > 0) return;
    const powerVisible=state.platforms.some(p=>p.hasPower), ammoVisible=state.platforms.some(p=>p.hasAmmo);
    const message=state.fireUpgradeHint>0 ? `🔥 ¡FUEGO ANDINO NIVEL ${state.fireLevel}! · MÁS GRANDE Y PODEROSO` : ammoVisible ? '↑ SUBE A LA NUBE · RECARGA COMPLETA: 10 SOLES' : state.powerUnlocked && state.ammo===0 ? '☀ SIN MUNICIÓN · RESISTE HASTA LA NUBE DE SOLES' : state.powerUnlocked ? `🔥 FUEGO ANDINO NIVEL ${state.fireLevel} · X / F PARA LANZAR` : powerVisible ? '↑ SALTA A LA NUBE Y RECOGE EL FUEGO ANDINO' : '🔒 EL FUEGO ANDINO ESTÁ MÁS ADELANTE';
    const hintTime=Math.max(state.powerHint,state.fireUpgradeHint),width=500;ctx.globalAlpha=Math.min(1,hintTime/22);px(W/2-width/2,58,width,43,COLORS.ink);
    ctx.fillStyle=state.powerUnlocked?COLORS.gold:COLORS.cream;ctx.font='23px "Jersey 10"';ctx.textAlign='center';ctx.fillText(message,W/2,87);ctx.globalAlpha=1;
  }
  function drawDuelHearts() {
    if (!state.obstacles.some(o=>o.kind==='giant'&&!o.dead)) return;
    px(18,17,154,49,COLORS.ink);px(23,22,144,39,'#fff5d6dd');
    ctx.textAlign='left';ctx.fillStyle=COLORS.ink;ctx.font='12px "Jersey 10"';ctx.fillText('VIDAS DEL DUELO',31,36);
    ctx.fillStyle='#e95324';ctx.font='27px "Jersey 10"';ctx.fillText(`${'♥ '.repeat(state.duelLives)}${'♡ '.repeat(Math.max(0,3-state.duelLives))}`.trim(),31,57);
  }
  function drawCollectibles() { state.collectibles.forEach(c => { if(c.got)return; const x=c.x,y=c.y,thin=Math.abs(Math.cos(c.spin));
    // Placa clara y destellos para separar el tesoro de cualquier fondo.
    ctx.fillStyle='#fff5d6dc';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(x+15,y+15,20,0,Math.PI*2);ctx.fill();ctx.stroke();
    const pulse=2+Math.sin(state.time*.16+c.spin)*2;px(x+12,y-10-pulse,6,9,COLORS.cream);px(x+12,y+31+pulse,6,9,COLORS.cream);px(x-9-pulse,y+12,9,6,COLORS.cream);px(x+30+pulse,y+12,9,6,COLORS.cream);
    ctx.save();ctx.translate(x+15,y+15);ctx.scale(Math.max(.18,thin),1);ctx.translate(-15,-15);
    if(c.type==='sun'){ctx.fillStyle=COLORS.gold;ctx.beginPath();ctx.arc(15,15,14,0,Math.PI*2);ctx.fill();px(10,6,10,18,COLORS.orange);px(6,10,18,10,COLORS.orange);px(11,11,8,8,COLORS.gold);}
    if(c.type==='coca'){ctx.fillStyle=COLORS.teal;ctx.beginPath();ctx.ellipse(15,15,9,15,.7,0,Math.PI*2);ctx.fill();px(14,5,2,22,COLORS.cream);}
    if(c.type==='corn'){px(9,2,14,27,COLORS.gold);for(let yy=5;yy<25;yy+=7)for(let xx=10;xx<22;xx+=6)px(xx,yy,4,4,'#fff0a1');px(3,13,8,16,COLORS.teal);px(22,13,7,16,COLORS.teal);}
    if(c.type==='textile'){px(3,5,24,22,COLORS.purple);px(7,5,5,22,COLORS.orange);px(17,5,5,22,COLORS.gold);}
    if(c.type==='pot'){px(8,4,14,6,'#b75f35');px(5,9,20,17,'#d77a42');px(10,12,10,4,COLORS.cream);}
    ctx.restore(); }); }
  function drawParticles(){state.particles.forEach(p=>px(p.x,p.y,p.size,p.size,p.color));}

  resetGame(); draw();
})();
