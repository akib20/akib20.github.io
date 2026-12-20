/* ---------- p-bit Ising machine: 3-coloring of a 10-node graph ---------- */
(function () {
  var NS = "http://www.w3.org/2000/svg";
  var svg = document.getElementById("graph");
  if (!svg) return;

  var N = 10, C = 3;            // nodes, colors -> 30 p-bits (one-hot encoding)
  var A = 1, B = 1;             // one-hot penalty, clash penalty
  var SWEEPS = 180;             // length of one annealing run
  var BMIN = 0.1, BMAX = 6;     // inverse temperature range
  var RATE = 20;                // sweeps per second
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Petersen graph: 3-colorable, 15 edges
  var cx = 200, cy = 166, R = 136, r = 64, pos = [], edges = [], nbr = [];
  for (var i = 0; i < 5; i++) {
    var a = (-90 + 72 * i) * Math.PI / 180;
    pos[i] = [cx + R * Math.cos(a), cy + R * Math.sin(a)];
    pos[i + 5] = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  }
  for (i = 0; i < 5; i++) {
    edges.push([i, (i + 1) % 5], [i, i + 5], [5 + i, 5 + (i + 2) % 5]);
  }
  for (i = 0; i < N; i++) nbr.push([]);
  edges.forEach(function (e) { nbr[e[0]].push(e[1]); nbr[e[1]].push(e[0]); });

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function arcPath(x, y, rad, a0, a1) {
    var p0 = [x + rad * Math.cos(a0 * Math.PI / 180), y + rad * Math.sin(a0 * Math.PI / 180)];
    var p1 = [x + rad * Math.cos(a1 * Math.PI / 180), y + rad * Math.sin(a1 * Math.PI / 180)];
    return "M" + p0[0].toFixed(2) + " " + p0[1].toFixed(2) + " A" + rad + " " + rad + " 0 0 1 " + p1[0].toFixed(2) + " " + p1[1].toFixed(2);
  }

  var gE = el("g", {}, svg), gN = el("g", {}, svg);
  var edgeEls = edges.map(function (e) {
    return el("line", { "class": "edge", x1: pos[e[0]][0], y1: pos[e[0]][1], x2: pos[e[1]][0], y2: pos[e[1]][1] }, gE);
  });
  var coreEls = [], arcEls = [];
  for (i = 0; i < N; i++) {
    coreEls.push(el("circle", { "class": "core", cx: pos[i][0], cy: pos[i][1], r: 16 }, gN));
    for (var c = 0; c < C; c++) {
      var a0 = -90 + c * 120 + 9, a1 = -90 + (c + 1) * 120 - 9;
      arcEls.push(el("path", { "class": "arc c" + c, d: arcPath(pos[i][0], pos[i][1], 24, a0, a1) }, gN));
    }
  }

  var s = new Uint8Array(N * C), order = [];
  for (i = 0; i < N * C; i++) order.push(i);

  function randomize() { for (var k = 0; k < s.length; k++) s[k] = Math.random() < 0.5 ? 1 : 0; }

  // One sweep of sequential p-bit (Gibbs) updates in random order:
  // m_i = 1 with probability sigmoid(-beta * dE_i), where dE_i = E(m_i=1) - E(m_i=0)
  function sweep(beta) {
    for (var k = order.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1)), t = order[k]; order[k] = order[j]; order[j] = t;
    }
    for (var q = 0; q < order.length; q++) {
      var idx = order[q], v = (idx / C) | 0, col = idx % C, others = 0, same = 0;
      for (var d = 0; d < C; d++) if (d !== col) others += s[v * C + d];
      var nb = nbr[v];
      for (var m = 0; m < nb.length; m++) same += s[nb[m] * C + col];
      var dE = A * (2 * others - 1) + B * same;
      s[idx] = Math.random() < 1 / (1 + Math.exp(beta * dE)) ? 1 : 0;
    }
  }

  function measure() {
    var bad = 0, clashes = 0, colorOf = [];
    for (var v = 0; v < N; v++) {
      var n = 0, which = -1;
      for (var c = 0; c < C; c++) if (s[v * C + c]) { n++; which = c; }
      colorOf[v] = n === 1 ? which : -1;
      if (n !== 1) bad++;
    }
    var clashFlags = edges.map(function (e) {
      for (var c = 0; c < C; c++) if (s[e[0] * C + c] && s[e[1] * C + c]) return true;
      return false;
    });
    clashFlags.forEach(function (f) { if (f) clashes++; });
    return { bad: bad, clashes: clashes, colorOf: colorOf, clashFlags: clashFlags };
  }

  // UI
  var statusEl = document.getElementById("solver-status");
  var rClash = document.getElementById("r-clash"), rBad = document.getElementById("r-bad");
  var rSweep = document.getElementById("r-sweep"), rBeta = document.getElementById("r-beta");
  var traceEl = document.getElementById("trace-line");
  var slider = document.getElementById("beta");
  var annealBtn = document.getElementById("anneal"), pauseBtn = document.getElementById("pause");

  var mode = "idle", running = false, t = 0, total = 0, beta = BMIN, acc = 0, last = null;
  var trace = [], visible = true, lastStatus = "", solvedAt = null;

  function sliderToBeta(v) { return BMIN * Math.pow(BMAX / BMIN, v / 100); }
  function betaToSlider(b) { return Math.round(100 * Math.log(b / BMIN) / Math.log(BMAX / BMIN)); }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function setStatus(text) { if (text !== lastStatus) { statusEl.textContent = text; lastStatus = text; } }
  function setPause() { pauseBtn.textContent = running ? "Pause" : "Resume"; }

  function render() {
    var m = measure();
    for (var v = 0; v < N; v++) {
      var cls = "core" + (m.colorOf[v] >= 0 ? " is" + m.colorOf[v] : "");
      if (coreEls[v].getAttribute("class") !== cls) coreEls[v].setAttribute("class", cls);
      for (var c = 0; c < C; c++) arcEls[v * C + c].classList.toggle("on", !!s[v * C + c]);
    }
    m.clashFlags.forEach(function (f, k) { edgeEls[k].classList.toggle("clash", f); });
    rClash.textContent = m.clashes;
    rBad.textContent = m.bad;
    rSweep.textContent = total;
    rBeta.textContent = beta.toFixed(2);
    slider.setAttribute("aria-valuetext", "beta " + beta.toFixed(2));

    var maxE = 16, d = "";
    for (var k = 0; k < trace.length; k++) {
      var y = 39.5 - Math.min(trace[k], maxE) / maxE * 37;
      d += (k ? "L" : "M") + k + " " + y.toFixed(2);
    }
    traceEl.setAttribute("d", d);
    return m;
  }

  function finish() {
    running = false; setPause();
    var m = measure();
    if (m.bad === 0 && m.clashes === 0) {
      setStatus("Solved: a valid 3-coloring, reached at sweep " + (solvedAt || total) + ".");
    } else {
      var parts = [];
      if (m.clashes) parts.push(plural(m.clashes, "clash", "clashes"));
      if (m.bad) parts.push(plural(m.bad, "undecided node", "undecided nodes"));
      setStatus("Frozen in a local minimum with " + parts.join(" and ") + ". Anneal again to retry.");
    }
  }

  function step() {
    if (mode === "anneal") {
      beta = BMIN * Math.pow(BMAX / BMIN, t / (SWEEPS - 1));
      slider.value = betaToSlider(beta);
    }
    sweep(beta);
    total++;
    var m = measure();
    trace.push(m.bad + m.clashes);
    if (m.bad + m.clashes === 0) { if (solvedAt === null) solvedAt = total; } else solvedAt = null;
    if (trace.length > 180) trace.shift();
    if (mode === "anneal") {
      t++;
      if (t >= SWEEPS) finish();
    }
  }

  function frame(ts) {
    if (last === null) last = ts;
    var dt = Math.min(0.1, (ts - last) / 1000);
    last = ts;
    if (running && visible && !document.hidden) {
      acc += dt * RATE;
      var n = Math.floor(acc);
      acc -= n;
      while (n-- > 0 && running) step();
      render();
    }
    requestAnimationFrame(frame);
  }

  function startAnneal() {
    randomize(); t = 0; total = 0; trace = []; acc = 0; solvedAt = null;
    beta = BMIN; slider.value = 0;
    mode = "anneal"; running = true; setPause();
    setStatus("Annealing: β rises from hot to cold.");
    annealBtn.textContent = "Anneal again";
    render();
  }

  annealBtn.addEventListener("click", startAnneal);
  pauseBtn.addEventListener("click", function () {
    if (running) {
      running = false;
      setStatus("Paused at sweep " + total + ".");
    } else {
      if (mode !== "anneal" || t >= SWEEPS) {
        mode = "manual";
        setStatus("Manual temperature. Drag left to heat, right to cool.");
      } else {
        setStatus("Annealing: β rises from hot to cold.");
      }
      running = true;
    }
    setPause();
  });
  slider.addEventListener("input", function () {
    beta = sliderToBeta(+slider.value);
    if (mode !== "manual") setStatus("Manual temperature. Drag left to heat, right to cool.");
    mode = "manual"; running = true; setPause();
    annealBtn.textContent = "Anneal again";
    render();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; }, { threshold: 0.1 }).observe(svg);
  }

  randomize();
  render();
  setPause();
  if (reduceMotion) {
    running = false; setPause();
    pauseBtn.textContent = "Run";
  } else {
    startAnneal();
  }
  requestAnimationFrame(frame);
})();
