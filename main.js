(() => {
  const canvas = document.getElementById("hex-field");
  const ctx = canvas.getContext("2d", { alpha: true });
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const navToggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    hexes: [],
    pointer: { x: -9999, y: -9999, active: false },
    pulses: [],
    running: true,
    frame: 0,
    lastPulse: 0,
  };

  window.__glHexFrames = 0;

  function hexMetrics(size) {
    return {
      size,
      width: Math.sqrt(3) * size,
      height: size * 2,
      vert: size * 1.5,
    };
  }

  function buildHexes() {
    const size = state.width < 720 ? 28 : 36;
    const m = hexMetrics(size);
    const hexes = [];
    const cols = Math.ceil(state.width / m.width) + 3;
    const rows = Math.ceil(state.height / m.vert) + 3;

    for (let row = -1; row < rows; row += 1) {
      for (let col = -1; col < cols; col += 1) {
        const x = col * m.width + (row % 2 === 0 ? 0 : m.width / 2);
        const y = row * m.vert;
        hexes.push({ x, y, size, phase: (col * 0.37 + row * 0.21) % (Math.PI * 2) });
      }
    }

    state.hexes = hexes;
    state.metrics = m;
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    buildHexes();
    if (reduceMotion.matches) draw(0);
  }

  function drawHex(x, y, size) {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = (Math.PI / 180) * (60 * i - 30);
      const px = x + size * Math.cos(angle);
      const py = y + size * Math.sin(angle);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function spawnPulse(now) {
    if (now - state.lastPulse < 1400) return;
    state.lastPulse = now;
    state.pulses.push({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      born: now,
      life: 2800 + Math.random() * 1200,
    });
    if (state.pulses.length > 5) state.pulses.shift();
  }

  function draw(now) {
    const t = now * 0.001;
    const driftX = reduceMotion.matches ? 0 : Math.sin(t * 0.18) * 10;
    const driftY = reduceMotion.matches ? 0 : Math.cos(t * 0.14) * 8;
    ctx.clearRect(0, 0, state.width, state.height);

    if (!reduceMotion.matches) spawnPulse(now);
    state.pulses = state.pulses.filter((pulse) => now - pulse.born < pulse.life);

    ctx.lineWidth = 1;

    for (let i = 0; i < state.hexes.length; i += 1) {
      const hex = state.hexes[i];
      const x = hex.x + driftX;
      const y = hex.y + driftY;
      const organic = reduceMotion.matches ? 0 : Math.sin(t * 0.7 + hex.phase) * 0.5 + 0.5;
      let glow = 0.08 + organic * 0.05;

      if (state.pointer.active) {
        const dx = x - state.pointer.x;
        const dy = y - state.pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 150) glow += (1 - dist / 150) * 0.72;
      }

      for (let p = 0; p < state.pulses.length; p += 1) {
        const pulse = state.pulses[p];
        const age = (now - pulse.born) / pulse.life;
        const radius = age * Math.max(state.width, state.height) * 0.55;
        const dist = Math.hypot(x - pulse.x, y - pulse.y);
        const band = Math.abs(dist - radius);
        if (band < 46) glow += (1 - band / 46) * (1 - age) * 0.85;
      }

      drawHex(x, y, hex.size - 1.2);
      ctx.strokeStyle = `rgba(0, 229, 255, ${Math.min(glow, 0.9)})`;
      ctx.stroke();

      if (glow > 0.28) {
        ctx.fillStyle = `rgba(0, 229, 255, ${(glow - 0.28) * 0.12})`;
        ctx.fill();
      }
    }

    state.frame += 1;
    window.__glHexFrames = state.frame;
    canvas.dataset.ready = "1";
    canvas.dataset.frames = String(state.frame);
  }

  function loop(now) {
    if (!state.running) return;
    draw(now);
    if (!reduceMotion.matches) requestAnimationFrame(loop);
  }

  function onPointer(event) {
    const point = event.touches ? event.touches[0] : event;
    state.pointer.x = point.clientX;
    state.pointer.y = point.clientY;
    state.pointer.active = true;
  }

  function setupNav() {
    if (!navToggle || !nav) return;

    navToggle.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        nav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
        navToggle.setAttribute("aria-label", "Open menu");
      });
    });
  }

  function setupReveal() {
    const nodes = document.querySelectorAll(".reveal");
    if (reduceMotion.matches || !("IntersectionObserver" in window)) {
      nodes.forEach((node) => node.classList.add("is-in"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -8% 0px" }
    );

    nodes.forEach((node) => observer.observe(node));
    window.setTimeout(() => {
      nodes.forEach((node) => node.classList.add("is-in"));
    }, 1800);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerleave", () => {
    state.pointer.active = false;
  });
  reduceMotion.addEventListener("change", () => {
    state.running = false;
    resize();
    state.running = true;
    requestAnimationFrame(loop);
  });

  setupNav();
  setupReveal();
  resize();
  requestAnimationFrame(loop);
})();
