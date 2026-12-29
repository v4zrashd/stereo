/* stereo — ওয়েব মিউজিক প্লেয়ার
 * কোনো বিল্ড টুল ছাড়াই চলে: শুধু index.html খুলেই দেখুন।
 */

(() => {
  "use strict";

  // ---------- ডেমো ট্র্যাক ----------
  const DEMO_TRACKS = [
    { title: "SoundHelix Song 1", artist: "T. Schürger", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
    { title: "SoundHelix Song 2", artist: "T. Schürger", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
    { title: "SoundHelix Song 3", artist: "T. Schürger", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" },
    { title: "SoundHelix Song 4", artist: "T. Schürger", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3" },
  ];

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const audio = $("audio");
  const trackListEl = $("trackList");
  const emptyState = $("emptyState");
  const trackCount = $("trackCount");
  const titleEl = $("trackTitle");
  const artistEl = $("trackArtist");
  const seekBar = $("seekBar");
  const volumeBar = $("volumeBar");
  const curTimeEl = $("currentTime");
  const durEl = $("duration");
  const playBtn = $("playBtn");
  const albumArt = $("albumArt");
  const dropZone = $("dropZone");
  const fileInput = $("fileInput");

  // ---------- স্টেট ----------
  let tracks = [...DEMO_TRACKS];
  let index = -1;
  let playing = false;
  let seeking = false;
  let shuffle = false;
  let repeat = "off"; // off | all | one
  let lastVolume = 0.8;

  // ---------- ইউটিলিটি ----------
  const formatTime = (s) => {
    if (!isFinite(s) || s < 0) return "0:00";
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, "0")}`;
  };

  const bnNum = (n) => n.toLocaleString("bn-BD");

  const setRangeFill = (el, pct) => el.style.setProperty("--val", `${Math.max(0, Math.min(100, pct))}%`);

  // ---------- প্লেলিস্ট রেন্ডার ----------
  function renderList() {
    trackListEl.innerHTML = "";

    tracks.forEach((t, i) => {
      const li = document.createElement("li");
      li.className = "track-item" + (i === index ? " active" : "");
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", i === index ? "true" : "false");

      const num = document.createElement("span");
      num.className = "track-num";
      num.textContent = i === index && playing ? "♪" : bnNum(i + 1);

      const info = document.createElement("div");
      info.className = "track-info";

      const name = document.createElement("div");
      name.className = "track-name";
      name.textContent = t.title;

      const sub = document.createElement("div");
      sub.className = "track-sub";
      sub.textContent = t.artist || (t.isLocal ? "লোকাল ফাইল" : "—");

      info.append(name, sub);

      const rm = document.createElement("button");
      rm.className = "track-remove";
      rm.type = "button";
      rm.title = "সরান";
      rm.setAttribute("aria-label", `${t.title} সরান`);
      rm.textContent = "✕";
      rm.addEventListener("click", (e) => {
        e.stopPropagation();
        removeTrack(i);
      });

      li.append(num, info, rm);
      li.addEventListener("click", () => selectTrack(i, true));
      trackListEl.appendChild(li);
    });

    trackCount.textContent = bnNum(tracks.length);
    emptyState.classList.toggle("hidden", tracks.length > 0);
  }

  // ---------- ট্র্যাক নির্বাচন ----------
  function selectTrack(i, autoplay = false) {
    if (i < 0 || i >= tracks.length) return;
    index = i;
    const t = tracks[i];

    audio.src = t.url;
    audio.load();

    titleEl.textContent = t.title;
    artistEl.textContent = t.artist || (t.isLocal ? "লোকাল ফাইল" : "—");
    document.title = `${t.title} · stereo`;

    seekBar.value = 0;
    setRangeFill(seekBar, 0);
    curTimeEl.textContent = "0:00";
    durEl.textContent = "0:00";

    renderList();
    if (autoplay) play();
  }

  function removeTrack(i) {
    const wasActive = i === index;
    tracks.splice(i, 1);

    if (tracks.length === 0) {
      stop();
      index = -1;
      audio.removeAttribute("src");
      titleEl.textContent = "কোনো ট্র্যাক নির্বাচন করা হয়নি";
      artistEl.textContent = "stereo ওয়েব প্লেয়ার";
      document.title = "stereo — Web Music Player";
    } else if (wasActive) {
      const next = i >= tracks.length ? 0 : i;
      stop();
      selectTrack(next, false);
    } else if (i < index) {
      index -= 1;
    }

    renderList();
  }

  // ---------- প্লেব্যাক কন্ট্রোল ----------
  async function play() {
    if (index === -1 && tracks.length) selectTrack(0, false);
    if (index === -1) return;
    try {
      await audio.play();
    } catch (err) {
      console.warn("প্লে করা যায়নি:", err.message);
    }
  }

  function pause() {
    audio.pause();
  }

  function stop() {
    audio.pause();
    audio.currentTime = 0;
    playing = false;
    syncPlayUI();
  }

  function togglePlay() {
    if (index === -1) return;
    playing ? pause() : play();
  }

  function nextTrack(manual = false) {
    if (!tracks.length) return;
    if (!manual && repeat === "one") {
      audio.currentTime = 0;
      play();
      return;
    }
    let n;
    if (shuffle && tracks.length > 1) {
      do { n = Math.floor(Math.random() * tracks.length); } while (n === index);
    } else {
      n = index + 1;
      if (n >= tracks.length) {
        if (repeat === "all" || manual) n = 0;
        else { stop(); return; }
      }
    }
    selectTrack(n, true);
  }

  function prevTrack() {
    if (!tracks.length) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    let n = index - 1;
    if (n < 0) n = repeat === "all" || shuffle ? tracks.length - 1 : 0;
    selectTrack(n, true);
  }

  function syncPlayUI() {
    playBtn.classList.toggle("is-playing", playing);
    playBtn.setAttribute("aria-label", playing ? "থামান" : "চালান");
    albumArt.classList.toggle("spinning", playing);
    renderList();
  }

  // ---------- অডিও ইভেন্ট ----------
  audio.addEventListener("play", () => { playing = true; syncPlayUI(); });
  audio.addEventListener("pause", () => { playing = false; syncPlayUI(); });

  audio.addEventListener("loadedmetadata", () => {
    durEl.textContent = formatTime(audio.duration);
  });

  audio.addEventListener("timeupdate", () => {
    if (seeking || !isFinite(audio.duration)) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    seekBar.value = pct;
    setRangeFill(seekBar, pct);
    curTimeEl.textContent = formatTime(audio.currentTime);
  });

  audio.addEventListener("ended", () => nextTrack(false));

  audio.addEventListener("error", () => {
    if (!audio.getAttribute("src")) return;
    titleEl.textContent = "ট্র্যাট লোড করা যায়নি";
    artistEl.textContent = "সংযোগ পরীক্ষা করুন";
    playing = false;
    syncPlayUI();
  });

  // ---------- সিক ও ভলিউম ----------
  seekBar.addEventListener("pointerdown", () => { seeking = true; });
  seekBar.addEventListener("input", () => {
    setRangeFill(seekBar, Number(seekBar.value));
    if (isFinite(audio.duration)) {
      curTimeEl.textContent = formatTime((seekBar.value / 100) * audio.duration);
    }
  });
  const commitSeek = () => {
    if (seeking && isFinite(audio.duration)) {
      audio.currentTime = (seekBar.value / 100) * audio.duration;
    }
    seeking = false;
  };
  seekBar.addEventListener("pointerup", commitSeek);
  seekBar.addEventListener("change", commitSeek);

  volumeBar.addEventListener("input", () => {
    const v = Number(volumeBar.value) / 100;
    audio.volume = v;
    audio.muted = v === 0;
    if (v > 0) lastVolume = v;
    setRangeFill(volumeBar, Number(volumeBar.value));
    syncMuteUI();
  });

  function syncMuteUI() {
    $("muteBtn").classList.toggle("is-muted", audio.muted || audio.volume === 0);
  }

  $("muteBtn").addEventListener("click", () => {
    if (audio.muted || audio.volume === 0) {
      audio.muted = false;
      audio.volume = lastVolume || 0.8;
      volumeBar.value = Math.round(audio.volume * 100);
    } else {
      lastVolume = audio.volume;
      audio.muted = true;
    }
    setRangeFill(volumeBar, Number(volumeBar.value));
    syncMuteUI();
  });

  // ---------- কন্ট্রোল বাটন ----------
  playBtn.addEventListener("click", togglePlay);
  $("nextBtn").addEventListener("click", () => nextTrack(true));
  $("prevBtn").addEventListener("click", prevTrack);

  $("shuffleBtn").addEventListener("click", (e) => {
    shuffle = !shuffle;
    e.currentTarget.setAttribute("aria-pressed", String(shuffle));
  });

  $("repeatBtn").addEventListener("click", (e) => {
    repeat = repeat === "off" ? "all" : repeat === "all" ? "one" : "off";
    const btn = e.currentTarget;
    btn.setAttribute("aria-pressed", String(repeat !== "off"));
    btn.title = repeat === "off" ? "রিপিট বন্ধ" : repeat === "all" ? "সব রিপিট" : "একটি রিপিট";
  });

  // ---------- ফাইল যোগ (ড্র্যাগ অ্যান্ড ড্রপ) ----------
  function addFiles(fileList) {
    const files = [...fileList].filter((f) => f.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(f.name));
    if (!files.length) return;

    const firstNew = tracks.length;
    files.forEach((f) => {
      tracks.push({
        title: f.name.replace(/\.[^.]+$/, ""),
        artist: "লোকাল ফাইল",
        url: URL.createObjectURL(f),
        isLocal: true,
      });
    });

    renderList();
    if (index === -1) selectTrack(firstNew, true);
  }

  dropZone.addEventListener("click", () => fileInput.click());
  dropZone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); }
  });
  fileInput.addEventListener("change", () => { addFiles(fileInput.files); fileInput.value = ""; });

  ["dragenter", "dragover"].forEach((ev) =>
    dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.add("dragover"); })
  );
  ["dragleave", "drop"].forEach((ev) =>
    dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.remove("dragover"); })
  );
  dropZone.addEventListener("drop", (e) => addFiles(e.dataTransfer.files));

  // পুরো পেজে ড্রপ করলে ব্রাউজার ফাইল খোলে না
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => e.preventDefault());

  // ---------- কীবোর্ড শর্টকাট ----------
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    switch (e.key) {
      case " ":
        e.preventDefault();
        togglePlay();
        break;
      case "ArrowRight":
        if (isFinite(audio.duration)) audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
        break;
      case "ArrowLeft":
        audio.currentTime = Math.max(0, audio.currentTime - 5);
        break;
      case "ArrowUp":
        e.preventDefault();
        volumeBar.value = Math.min(100, Number(volumeBar.value) + 5);
        volumeBar.dispatchEvent(new Event("input"));
        break;
      case "ArrowDown":
        e.preventDefault();
        volumeBar.value = Math.max(0, Number(volumeBar.value) - 5);
        volumeBar.dispatchEvent(new Event("input"));
        break;
      case "n": nextTrack(true); break;
      case "p": prevTrack(); break;
    }
  });

  // ---------- থিম ----------
  const themeBtn = $("themeToggle");
  const savedTheme = localStorage.getItem("stereo-theme");
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;

  themeBtn.addEventListener("click", () => {
    const cur = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = cur;
    localStorage.setItem("stereo-theme", cur);
  });

  // ---------- ভিজুয়ালাইজার ----------
  const canvas = $("visualizer");
  const ctx = canvas.getContext("2d");
  let amp = 0.12;

  function drawVisualizer(now) {
    const W = canvas.width, H = canvas.height;
    const cx = W / 2, cy = H / 2;
    const t = now / 1000;
    const target = playing ? 1 : 0.12;
    amp += (target - amp) * 0.07;

    ctx.clearRect(0, 0, W, H);

    const bars = 40;
    const inner = W * 0.29;

    for (let i = 0; i < bars; i++) {
      const phase = (i / bars) * Math.PI * 2 + t * 0.35;
      const wob =
        Math.sin(t * 3.1 + i * 0.7) * 0.5 +
        Math.sin(t * 5.4 + i * 1.9) * 0.3 +
        Math.sin(t * 7.7 + i * 0.31) * 0.2;

      const len = 6 + (wob * 0.5 + 0.65) * 34 * amp;
      const hue = 255 - (i / bars) * 70; // বেগুনি → সায়ান

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phase);
      ctx.strokeStyle = `hsla(${hue}, 85%, 65%, ${0.35 + 0.55 * amp})`;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(inner, 0);
      ctx.lineTo(inner + len, 0);
      ctx.stroke();
      ctx.restore();
    }

    requestAnimationFrame(drawVisualizer);
  }

  requestAnimationFrame(drawVisualizer);

  // ---------- ইনিশিয়ালাইজ ----------
  audio.volume = 0.8;
  setRangeFill(volumeBar, 80);
  setRangeFill(seekBar, 0);
  renderList();
  syncMuteUI();
})();
