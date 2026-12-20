(() => {
  const game = document.querySelector(".arcade");
  const canvas = game.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    game.hidden = true;
    document.querySelector(".play-tabs").hidden = true;
    document.querySelector(".demo").hidden = false;
    return;
  }
  const speed = game.querySelector(".speeds");
  const start = game.querySelector(".start-game");
  const sound = game.querySelector(".sound");
  const message = game.querySelector(".snake-message");
  const status = game.querySelector('[role="status"]');
  const score = game.querySelector(".points");
  const record = game.querySelector(".best");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const cols = 28, rows = 17, cell = 32;
  const directions = {left: [-1,0], right: [1,0], up: [0,-1], down: [0,1]};
  const keys = {a:"left", arrowleft:"left", d:"right", arrowright:"right",
    w:"up", arrowup:"up", s:"down", arrowdown:"down"};
  let state, snake, previous, flag, heading, turns, points, best = 0;
  let frame, last, elapsed, burst, audio, inView = false;
  try { best = Number(localStorage.getItem("zox-snake-best")) || 0; } catch {}

  function tone(frequency, end, duration) {
    if (!audio || sound.getAttribute("aria-pressed") !== "true") return;
    const t = audio.currentTime;
    const wave = audio.createOscillator();
    const gain = audio.createGain();
    wave.type = "triangle";
    wave.frequency.setValueAtTime(frequency,t);
    wave.frequency.exponentialRampToValueAtTime(end,t+duration);
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(.14,t+.01);
    gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    wave.connect(gain).connect(audio.destination);
    wave.start(t);
    wave.stop(t+duration);
  }

  sound.hidden = !window.AudioContext;
  sound.onclick = () => {
    const enabled = sound.getAttribute("aria-pressed") !== "true";
    audio ??= new AudioContext();
    audio.resume();
    sound.setAttribute("aria-pressed",String(enabled));
    sound.title = enabled ? "Mute sound" : "Enable sound";
    tone(470,810,.12);
  };

  function updateScore() {
    if (points > best) {
      best = points;
      try { localStorage.setItem("zox-snake-best", String(best)); } catch {}
    }
    score.value = String(points).padStart(3,"0");
    record.value = String(best).padStart(3,"0");
    if (points && !reduce.matches) {
      score.animate?.([{transform:"translateY(-.18em)",opacity:.5},{transform:"none",opacity:1}],{duration:220,easing:"ease-out"});
    }
  }

  function display(next) {
    state = next;
    const running = state === "running", paused = state === "paused";
    const ended = state === "over" || state === "won";
    const label = running ? "Pause" : paused ? "Resume" : ended ? "Play again" : "Start game";
    start.querySelector("span").textContent = label;
    start.querySelector("use").setAttribute("href",running ? "#i-pause" : "#i-play");
    game.dataset.state = state;
    speed.disabled = running || paused;
    message.hidden = !paused && !ended;
    if (!message.hidden) {
      const title = paused ? "Paused" : state === "won" ? "Board cleared" : "Game over";
      message.querySelector("strong").textContent = title;
      message.querySelector(":scope > span").textContent = "Score " + points + "  /  Best " + best;
      message.querySelector("button span").textContent = label;
      status.textContent = title + ". Score " + points;
    } else {
      status.textContent = running ? "Playing. Press Space to pause." : "Ready";
    }
    cancelAnimationFrame(frame);
    last = performance.now();
    if (paused) previous = snake;
    draw(1);
    if (running) frame = requestAnimationFrame(tick);
    if (state === "ready") idle();
  }

  function reset() {
    // Start with the body tracing a pixel Z.
    snake = [[16,11],[15,11],[14,11],[13,11],[12,11],[11,11],[10,11],[9,11],[8,11],[7,11],
      [7,10],[8,10],[8,9],[9,9],[9,8],[10,8],[10,7],[11,7],[11,6],[12,6],[12,5],
      [13,5],[13,4],[12,4],[11,4],[10,4],[9,4],[8,4],[7,4],[6,4]];
    previous = snake;
    flag = [21,11];
    heading = directions.right;
    turns = [];
    points = elapsed = 0;
    burst = null;
    updateScore();
    display("ready");
  }

  function play() {
    if (state === "running") return display("paused");
    if (state === "over" || state === "won") reset();
    canvas.focus({preventScroll:true});
    const box = canvas.getBoundingClientRect();
    if (box.top < document.querySelector(".header").offsetHeight || box.bottom > innerHeight) {
      canvas.scrollIntoView({block:"center", behavior:"instant"});
    }
    tone(340,540,.12);
    display("running");
  }
  function turn(name) {
    if (state === "ready") play();
    if (state !== "running" || turns.length === 2) return;
    const next = directions[name], previousTurn = turns.at(-1) || heading;
    // Only permit a perpendicular turn. Two quick turns survive between ticks.
    if (next[0]*previousTurn[0] + next[1]*previousTurn[1] === 0) turns.push(next);
  }

  function placeFlag() {
    const occupied = new Set(snake.map(([x,y]) => y*cols+x));
    const free = [];
    for (let i=0; i<cols*rows; i++) if (!occupied.has(i)) free.push(i);
    if (!free.length) return null;
    const id = free[Math.floor(Math.random()*free.length)];
    return [id % cols, Math.floor(id/cols)];
  }

  function advance() {
    heading = turns.shift() || heading;
    const x = snake[0][0]+heading[0], y = snake[0][1]+heading[1];
    const eat = x === flag[0] && y === flag[1];
    const hit = snake.some(([sx,sy],i) => sx===x && sy===y && (eat || i<snake.length-1));
    if (x<0 || x>=cols || y<0 || y>=rows || hit) {
      tone(290,67,.35);
      display("over");
      return;
    }
    previous = snake;
    snake = [[x,y],...snake];
    if (!eat) { snake.pop(); return; }
    points++;
    updateScore();
    tone(650,1180,.16);
    burst = {x,y,at:performance.now()};
    flag = placeFlag();
    if (!flag) display("won");
  }

  // Wave the collectible on the ready screen only while it is on screen.
  function idle(now = performance.now()) {
    if (state !== "ready" || !inView || reduce.matches) return;
    if (now - last > 50) {
      last = now;
      draw(1);
    }
    frame = requestAnimationFrame(idle);
  }
  function updateIdle() {
    if (state !== "ready") return;
    cancelAnimationFrame(frame);
    idle();
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updateIdle();
    }).observe(canvas);
  }
  reduce.addEventListener("change",updateIdle);

  function tick(now) {
    if (state !== "running") return;
    const pace = Math.max(74, Number(speed.querySelector(":checked").value)-points*2);
    elapsed += Math.min(now-last,pace);
    last = now;
    if (elapsed >= pace) {
      elapsed -= pace;
      advance();
    }
    if (state !== "running") return;
    draw(reduce.matches ? 1 : elapsed/pace);
    frame = requestAnimationFrame(tick);
  }
  function draw(t) {
    const width = cols*cell, height = rows*cell;
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle = "#363636";
    for (let x = cell/2; x < width; x += cell) {
      for (let y = cell/2; y < height; y += cell) ctx.fillRect(x-1.25,y-1.25,2.5,2.5);
    }
    if (flag) {
      const x = (flag[0]+.5)*cell, y = (flag[1]+.5)*cell;
      const ripple = !reduce.matches && (state === "running" || state === "ready") ? Math.sin(last*.006) : 0;
      ctx.save();
      ctx.translate(x,y);
      ctx.beginPath();
      ctx.arc(0,0,22+ripple*3,0,2*Math.PI);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#767676";
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.fillRect(-8,-11,3,23);
      ctx.beginPath();
      ctx.moveTo(-6,-11);
      ctx.bezierCurveTo(-1,-16,5,-6+ripple*3,11,-11+ripple*3);
      ctx.lineTo(11,2+ripple*3);
      ctx.bezierCurveTo(5,7+ripple*3,-1,-3,-6,2);
      ctx.fill();
      ctx.restore();
    }

    // Draw tail first. Interpolate positions between fixed simulation steps.
    for (let i=snake.length-1; i>=0; i--) {
      const [x,y] = snake[i], [px,py] = previous[i] || snake[i];
      const cx = (px+(x-px)*t+.5)*cell, cy = (py+(y-py)*t+.5)*cell;
      const size = i===0 ? 32 : 29 - 7*i/snake.length;
      const luminance = Math.round(254-170*i/snake.length);
      ctx.fillStyle = "rgb("+luminance+" "+luminance+" "+luminance+")";
      ctx.beginPath();
      ctx.roundRect(cx-size/2,cy-size/2,size,size,i ? 5 : 9);
      ctx.fill();
      if (i===0) {
        ctx.save();
        ctx.translate(cx,cy);
        ctx.rotate(Math.atan2(heading[1],heading[0]));
        ctx.fillStyle = "#000";
        const blink = !reduce.matches && state==="ready" && last%3400 < 134;
        ctx.fillRect(4,-9,blink ? 1 : 5,5);
        ctx.fillRect(4,4,blink ? 1 : 5,5);
        ctx.restore();
      }
    }
    if (burst && !reduce.matches && state==="running") {
      const age = (last-burst.at)/400;
      if (age>=1) { burst = null; return; }
      ctx.save();
      ctx.translate((burst.x+.5)*cell,(burst.y+.5)*cell);
      ctx.fillStyle = "#fff";
      ctx.globalAlpha = 1-age;
      for (let i=0;i<8;i++) {
        ctx.rotate(Math.PI/4);
        ctx.fillRect(19+age*43,-2,7,4);
      }
      ctx.restore();
    }
  }

  start.onclick = play;
  message.querySelector("button").onclick = play;
  game.querySelector(".reset-game").onclick = reset;
  for (const btn of game.querySelectorAll("[data-turn]")) {
    const steer = () => {
      canvas.focus({preventScroll:true});
      turn(btn.dataset.turn);
    };
    // Don't wait for a mobile tap's synthesized click before steering.
    btn.onpointerdown = event => {
      if (event.button !== 0) return;
      event.preventDefault();
      steer();
    };
    btn.onclick = event => { if (!event.detail) steer(); };
  }

  game.addEventListener("keydown", event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.target.matches("input")) return;
    const key = event.key.toLowerCase();
    if (keys[key]) {
      event.preventDefault();
      turn(keys[key]);
    } else if (key==="escape" && state==="running") {
      display("paused");
    } else if (event.target===canvas && (key===" " || key==="enter")) {
      event.preventDefault();
      if (!event.repeat) play();
    }
  });

  let origin;
  canvas.addEventListener("pointerdown", event => {
    if (!event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    origin = [event.clientX,event.clientY];
  });
  canvas.addEventListener("pointermove", event => {
    if (!origin || !event.isPrimary) return;
    const dx = event.clientX-origin[0], dy = event.clientY-origin[1];
    if (Math.max(Math.abs(dx),Math.abs(dy)) < 18) return;
    turn(Math.abs(dx)>Math.abs(dy) ? (dx>0?"right":"left") : (dy>0?"down":"up"));
    origin = [event.clientX,event.clientY];
  });
  canvas.addEventListener("lostpointercapture", () => { origin = null; });

  function pause() { if (state==="running") display("paused"); }
  window.addEventListener("blur", pause);
  window.addEventListener("pagehide", pause);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  document.querySelector(".finder").addEventListener("toggle", event => {
    if (event.target.open) pause();
  });
  function checkBoardVisibility() {
    if (state !== "running") return;
    const rect = canvas.getBoundingClientRect();
    const top = document.querySelector(".header").offsetHeight;
    const visible = Math.min(rect.bottom, innerHeight) - Math.max(rect.top, top);
    if (visible < Math.min(rect.height, innerHeight-top)*.55) pause();
  }
  window.addEventListener("scroll",checkBoardVisibility,{passive:true});
  window.addEventListener("resize",checkBoardVisibility);

  const tabs = [...document.querySelectorAll(".play-tabs button")];
  const region = document.querySelector(".demo-block");
  function choose(tab) {
    for (const item of tabs) {
      const active = item === tab;
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
      document.getElementById(item.getAttribute("aria-controls")).hidden = !active;
    }
    if (game.hidden) pause();
  }
  for (const tab of tabs) {
    tab.onclick = () => {
      choose(tab);
      if (["#snake","#app-demo"].includes(location.hash)) {
        history.replaceState(null,"","#"+tab.getAttribute("aria-controls"));
      }
    };
    tab.onkeydown = event => {
      if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key==="Home" ? tabs[0] : event.key==="End" ? tabs[1] : tabs.find(btn=>btn!==tab);
      next.focus();
      next.click();
    };
  }
  function openHash() {
    const tab = tabs.find(btn => "#"+btn.getAttribute("aria-controls") === location.hash);
    if (!tab) return;
    choose(tab);
    tab.focus({preventScroll:true});
    // Let fragment navigation and font loading settle before aligning the tabs.
    function align(behavior) {
      requestAnimationFrame(() => {
        if (tab.getAttribute("aria-selected") === "true") region.scrollIntoView({block:"start", behavior});
      });
    }
    if (document.readyState === "complete") align("auto");
    else window.addEventListener("pageshow", () => align("instant"), {once:true});
  }
  reset();
  openHash();
  window.addEventListener("hashchange",openHash);
})();
