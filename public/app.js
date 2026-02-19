(() => {
  // DOM refs
  const healthBadge = document.getElementById("health-badge");
  const pgDot = document.getElementById("pg-dot");
  const pgLatency = document.getElementById("pg-latency");
  const redisDot = document.getElementById("redis-dot");
  const redisLatency = document.getElementById("redis-latency");
  const uptimeEl = document.getElementById("uptime");
  const topoPgDot = document.getElementById("topo-pg-dot");
  const topoRedisDot = document.getElementById("topo-redis-dot");
  const linePg = document.getElementById("line-app-pg");
  const lineRedis = document.getElementById("line-app-redis");

  // Track previous state for change detection
  let prevPg = null;
  let prevRedis = null;

  function flash(el) {
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
  }

  async function pollHealth() {
    try {
      const res = await fetch("/health");
      const data = await res.json();

      // Badge
      healthBadge.textContent = data.status;
      healthBadge.className = "card-badge " + data.status;

      // PostgreSQL
      const pg = data.services.postgres;
      pgDot.className = "status-dot " + (pg.connected ? "connected" : "disconnected");
      pgLatency.textContent = pg.connected ? pg.latencyMs + "ms" : "disconnected";

      // Flash on state change
      if (prevPg !== null && prevPg !== pg.connected) {
        flash(pgDot.parentElement.parentElement);
      }
      prevPg = pg.connected;

      // Redis
      const redis = data.services.redis;
      redisDot.className = "status-dot " + (redis.connected ? "connected" : "disconnected");
      redisLatency.textContent = redis.connected ? redis.latencyMs + "ms" : "disconnected";

      if (prevRedis !== null && prevRedis !== redis.connected) {
        flash(redisDot.parentElement.parentElement);
      }
      prevRedis = redis.connected;

      // Uptime
      uptimeEl.textContent = formatUptime(data.uptime);

      // Topology
      if (topoPgDot) {
        topoPgDot.className.baseVal = "topo-status " + (pg.connected ? "connected" : "disconnected");
      }
      if (topoRedisDot) {
        topoRedisDot.className.baseVal = "topo-status " + (redis.connected ? "connected" : "disconnected");
      }
      if (linePg) {
        linePg.className.baseVal = "topo-line " + (pg.connected ? "active" : "inactive");
      }
      if (lineRedis) {
        lineRedis.className.baseVal = "topo-line " + (redis.connected ? "active" : "inactive");
      }
    } catch {
      healthBadge.textContent = "error";
      healthBadge.className = "card-badge degraded";
    }
  }

  function formatUptime(seconds) {
    if (seconds < 60) return seconds + "s";
    if (seconds < 3600) return Math.floor(seconds / 60) + "m " + (seconds % 60) + "s";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h + "h " + m + "m";
  }

  // Deployment Info
  const envBadge = document.getElementById("env-badge");
  const infoHostname = document.getElementById("info-hostname");
  const infoEnv = document.getElementById("info-env");
  const infoNode = document.getElementById("info-node");
  const infoMemory = document.getElementById("info-memory");
  const infoStarted = document.getElementById("info-started");

  async function fetchInfo() {
    try {
      const res = await fetch("/api/info");
      const data = await res.json();

      infoHostname.textContent = data.hostname;
      infoHostname.title = data.hostname;
      infoEnv.textContent = data.environment;
      infoNode.textContent = data.nodeVersion;
      infoMemory.textContent = data.memoryMb + " MB";
      infoStarted.textContent = new Date(data.startedAt).toLocaleTimeString();

      envBadge.textContent = data.environment.toLowerCase();
      envBadge.className = "card-badge " + data.environment.toLowerCase();

      // Show namespace/pod if on K8s
      if (data.namespace) {
        infoHostname.textContent = data.podName || data.hostname;
        infoHostname.title = (data.podName || data.hostname) + " in " + data.namespace;
      }
    } catch {
      envBadge.textContent = "error";
      envBadge.className = "card-badge degraded";
    }
  }

  // Poll health every 2 seconds, info every 5 seconds (memory changes slowly)
  pollHealth();
  fetchInfo();
  setInterval(pollHealth, 2000);
  setInterval(fetchInfo, 5000);
})();
