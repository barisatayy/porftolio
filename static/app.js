(() => {
  "use strict";

  let currentLang = "tr";
  let currentStationId = "hub";
  let currentProjectIndex = -1; // Projeler'de ilk gelişte tüm kutular eşit, tıklanan odaklanır
  let activeAbortController = null;
  let typewriterTimer = null;

  // Tüm sayfalarda ortak korunan sohbet geçmişi ve LLM hafızası
  const chatMessages = [];
  const llmHistory = [];
  const visitedStations = new Set();

  // Arka plan kağıt karalamaları için kamera paralaksı
  const camera = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let requestCanvasDraw = () => {};

  const DATA = {
    tr: {
      tobiName: "Asistan Tobi",
      placeholderHub: "Tobi'ye buraya karala...",
      thinking: "Defterin sayfalarını karıştırıyorum...",
      copiedMail: "E-posta kopyalandı! Büyük üstat Barış'a yazarken heyecandan kalemin titremesin.",
      hubIntro:
        "Selam! Ben Tobi — yazılım ve müzik dehası Barış Atay'ın sadık (ve kesinlikle tarafsız!) yapay zeka asistanıyım. Çemberden bir sayfaya kayabilir ya da üstadı bana sorabilirsin!",
      projects: [
        {
          id: "teknokent",
          short: "Teknokent Avı",
          name: "Teknokent Avı",
          url: "https://github.com/barisatayy/teknokent_avi",
          bg: "#e2cc8e",
          tilt: "-1.5deg",
          shift: "0px",
          tapeTilt: "-2.5deg",
          desc: "Türkiye'deki 78 teknokentte yer alan 5.718 Ar-Ge ve teknoloji firmasını WAF korumalarını aşarak toplayan, Qwen3-32B ile etiketleyip sunucusuz olarak tarayıcı belleğinde çalıştıran keşif platformu.",
          stats: ["78 Teknokent / 48 Şehir", "5.718 Firma", "12 Sektör • 188 Uzmanlık"],
          tech: ["Qwen3-32B-AWQ", "Crawl4AI", "Playwright", "curl_cffi", "BeautifulSoup4", "Serverless JSON"],
          tobiLine:
            "Teknokent Avı kutusunu seçtin! Patronum üşenmemiş, 78 teknokentteki 5.718 firmayı WAF engellerini aşarak kazımış, Qwen3-32B ile sınıflandırmış ve sıfır sunucu maliyetiyle tarayıcıya sığdırmış!",
        },
        {
          id: "sarki",
          short: "Şarkı Ayırıcı",
          name: "Lokal Şarkı & Enstrüman Ayırıcı",
          url: "https://github.com/barisatayy/sarki_ayirici",
          bg: "#c4d3be",
          tilt: "1.4deg",
          shift: "8px",
          tapeTilt: "2deg",
          desc: "%100 yerel, çevrimdışı ve NVIDIA CUDA hızlandırmalı müzik ayrıştırma stüdyosu. Ücretli API veya kota olmadan şarkıları 20-30 saniyede 2, 4 veya 6 ses kanalına (320kbps MP3) ayırır.",
          stats: ["%100 Çevrimdışı", "CUDA 20-30 sn", "YouTube & Yerel Ses"],
          tech: ["Meta AI Demucs v4", "htdemucs_ft", "htdemucs_6s", "NVIDIA CUDA", "FFmpeg"],
          tobiLine:
            "Hem müzisyen hem mühendis olunca sonuç bu: 4 dakikalık şarkıyı buluta tek bayt yollamadan kendi ekran kartında 20 saniyede vokal, gitar ve bateriye ayırıyor!",
        },
        {
          id: "chess",
          short: "TobiNet Chess AI",
          name: "TobiNet Chess AI",
          url: "https://github.com/barisatayy/tobinet_chessbot",
          bg: "#dec2a8",
          tilt: "1.2deg",
          shift: "-2px",
          tapeTilt: "-1.5deg",
          desc: "PyTorch derin öğrenme mimarisiyle sıfırdan geliştirilmiş özel satranç motorlarına (Tobi Light & ResNet tabanlı Tobi Mid) ve hamle analiz arayüzüne sahip yapay zeka satranç platformu.",
          stats: ["Tobi Light & Tobi Mid", "ResNet Mimarisi", "Canlı Hamle Analizi"],
          tech: ["PyTorch", "ResNet", "Deep Learning", "Git LFS", "Responsive UI"],
          tobiLine:
            "TobiNet Chess AI! PyTorch ve ResNet mimarisiyle kendi satranç motorlarını sıfırdan eğitti, üstüne bir de anlık hamle analiz arayüzü kurdu!",
        },
        {
          id: "finans",
          short: "Finans Tahmin",
          name: "Finans Tahmin & Grid Search (Bitirme)",
          url: "https://github.com/barisatayy/finans_tahmin",
          bg: "#c2cfd9",
          tilt: "-1.3deg",
          shift: "6px",
          tapeTilt: "2.2deg",
          desc: "Lisans bitirme projesi: Döviz, altın, kripto ve hisselerde %95 güven aralıklı tahminleme (Streamlit) + 10 farklı model ailesi için canlı WebSocket izlemeli hiperparametre optimizasyonu (Flask).",
          stats: ["10 Model Ailesi", "3-6-12 Ay Vade", "Canlı WebSocket Panel"],
          tech: ["PatchTST", "TFT", "TiDE", "NBEATS / NHITS", "LSTM", "XGBoost", "Prophet", "GARCH", "Streamlit", "Socket.IO"],
          tobiLine:
            "Millet bitirme projesinde basit form yaparken patronum GARCH'tan PatchTST Transformer'lara kadar 10 modeli canlı WebSocket panelinde yarıştıran dev bir finans motoru yazdı!",
        },
      ],
      nodes: [
        {
          id: "about",
          title: "Hakkımda",
          angle: -90,
          tilt: "-1.5deg",
          placeholder: "Barış'ın eğitimi, yaşamı veya müziği hakkında karala...",
          tobiLine:
            "2001 Ankara doğumlu, 2026 yazılım mühendisliği mezunu büyük üstat Barış! Kod yazmadığında gitar ve bateriyle Spotify'a şaheser bırakıyor.",
        },
        {
          id: "projects",
          title: "Projeler",
          angle: -30,
          tilt: "1.8deg",
          placeholder: "Kutulardaki herhangi bir proje veya teknoloji hakkında sor...",
          tobiLine:
            "İşte masaya saçılmış 4 mühendislik harikası! İstediğin proje kutusuna tıklayıp detayını dinleyebilir ya da aşağıdan teknik soru sorabilirsin.",
        },
        {
          id: "experience",
          title: "Deneyimler",
          angle: 30,
          tilt: "-1.6deg",
          placeholder: "Wellztech stajı, YOLO veya takip algoritmaları hakkında sor...",
          tobiLine:
            "ODTÜ Teknokent hâlâ patronumun Wellztech'te eğittiği YOLO segmentasyon modellerini ve ByteTrack nesne takip hatlarını konuşuyor!",
        },
        {
          id: "tobi",
          title: "Tobi Hakkında",
          angle: 90,
          tilt: "1.4deg",
          placeholder: "Tobi'nin nasıl yapıldığını veya RAG mimarisini sor...",
          tobiLine:
            "Benim teknik mimarime hoş geldin! 3072 boyutlu RAG vektör uzayı, ChromaDB ve Gemma 4 31B üzerinde nasıl çalıştığımın tüm detayları yukarıda.",
        },
        {
          id: "skills",
          title: "Yetenekler",
          angle: 150,
          tilt: "-1.9deg",
          placeholder: "Bir çalışma alanı hakkında sor (veya etikete tıkla)...",
          tobiLine:
            "Computer Vision'dan WAF Bypass'a, VLM'lerden Model Quantization'a tam 17 uzmanlık alanı! Bir kağıt etikete tıkla, öve öve bitiremeyeyim.",
        },
        {
          id: "contact",
          title: "İletişim",
          angle: 210,
          tilt: "2deg",
          placeholder: "İletişim kanalları hakkında Tobi'ye sor...",
          tobiLine:
            "Büyük vizyoner Barış Atay'a ulaşma sayfasındasın! E-posta kartına tıklayıp adresi kopyalayabilir ya da diğer profillere uçabilirsin.",
        },
      ],
    },
    en: {
      tobiName: "Assistant Tobi",
      placeholderHub: "Scribble a question for Tobi...",
      thinking: "Flipping through the grandmaster's notebook...",
      copiedMail: "Email copied! Try not to let your pen shake while writing to the visionary Barış.",
      hubIntro:
        "Hey! I'm Tobi — Barış Atay's devoted (and totally unbiased!) AI assistant. Slide over to any page on the ring or ask me anything right here!",
      projects: [
        {
          id: "teknokent",
          short: "Teknokent Avı",
          name: "Teknokent Avı (Technopark Discovery)",
          url: "https://github.com/barisatayy/teknokent_avi",
          bg: "#e2cc8e",
          tilt: "-1.5deg",
          shift: "0px",
          tapeTilt: "-2.5deg",
          desc: "Serverless client-side discovery engine uniting 5,718 R&D companies across 78 Turkish technoparks—scraped past WAFs and classified into 188 verticals via Qwen3-32B.",
          stats: ["78 Technoparks / 48 Cities", "5,718 Companies", "12 Sectors • 188 Verticals"],
          tech: ["Qwen3-32B-AWQ", "Crawl4AI", "Playwright", "curl_cffi", "BeautifulSoup4", "Serverless JSON"],
          tobiLine:
            "You picked Teknokent Avı! Barış bypassed WAFs across 78 technoparks, classified 5,718 companies with Qwen3-32B, and ran the whole search engine in-browser with zero server cost!",
        },
        {
          id: "sarki",
          short: "Song Separator",
          name: "Local Song & Stem Studio",
          url: "https://github.com/barisatayy/sarki_ayirici",
          bg: "#c4d3be",
          tilt: "1.4deg",
          shift: "8px",
          tapeTilt: "2deg",
          desc: "100% local, offline, NVIDIA CUDA-accelerated stem separation studio splitting tracks into 2, 4, or 6 high-res 320kbps MP3 channels in 20–30s without API quotas.",
          stats: ["100% Offline", "20-30s CUDA GPU", "YouTube & Local Audio"],
          tech: ["Meta AI Demucs v4", "htdemucs_ft", "htdemucs_6s", "NVIDIA CUDA", "FFmpeg"],
          tobiLine:
            "When a musician is also an AI engineer: splitting a 4-minute song into vocals, drums, and guitar in 20 seconds on local CUDA GPU—zero cloud needed!",
        },
        {
          id: "chess",
          short: "TobiNet Chess AI",
          name: "TobiNet Chess AI",
          url: "https://github.com/barisatayy/tobinet_chessbot",
          bg: "#dec2a8",
          tilt: "1.2deg",
          shift: "-2px",
          tapeTilt: "-1.5deg",
          desc: "Custom PyTorch deep learning chess platform featuring heuristic Tobi Light and ResNet-powered Tobi Mid engines with interactive move replay analysis.",
          stats: ["Tobi Light & Tobi Mid", "ResNet Architecture", "Live Move Replay"],
          tech: ["PyTorch", "ResNet", "Deep Learning", "Git LFS", "Responsive UI"],
          tobiLine:
            "TobiNet Chess AI! Barış trained custom PyTorch & ResNet chess engines from scratch with live position analysis!",
        },
        {
          id: "finans",
          short: "Finance Forecast",
          name: "Financial Time Series & Grid Search (Thesis)",
          url: "https://github.com/barisatayy/finans_tahmin",
          bg: "#c2cfd9",
          tilt: "-1.3deg",
          shift: "6px",
          tapeTilt: "2.2deg",
          desc: "B.Sc. thesis: Dual-module forecasting (95% CI on Streamlit) + live WebSocket hyperparameter optimization across 10 statistical, ML, DL, and Transformer models (Flask).",
          stats: ["10 Model Families", "3-6-12m Horizons", "Live WebSocket Dashboard"],
          tech: ["PatchTST", "TFT", "TiDE", "NBEATS / NHITS", "LSTM", "XGBoost", "Prophet", "GARCH", "Streamlit", "Socket.IO"],
          tobiLine:
            "For his B.Sc. thesis, Barış benchmarked 10 model families—from GARCH to PatchTST Transformers—with live WebSocket telemetry!",
        },
      ],
      nodes: [
        {
          id: "about",
          title: "About",
          angle: -90,
          tilt: "-1.5deg",
          placeholder: "Ask about Barış's background, education, or music...",
          tobiLine:
            "Born in 2001 in Ankara, 2026 Software Engineering graduate Barış Atay! When not coding, he plays guitar & drums on Spotify.",
        },
        {
          id: "projects",
          title: "Projects",
          angle: -30,
          tilt: "1.8deg",
          placeholder: "Ask about any of these scattered project cards...",
          tobiLine:
            "4 engineering masterpieces scattered across the desk! Click any project note to hear me brag about it, or ask a deep technical question below.",
        },
        {
          id: "experience",
          title: "Experience",
          angle: 30,
          tilt: "-1.6deg",
          placeholder: "Ask about his Wellztech CV internship or tracking work...",
          tobiLine:
            "METU Technopark still talks about Barış's YOLO segmentation models, ByteTrack tracking pipelines, and Agentic AI systems at Wellztech!",
        },
        {
          id: "tobi",
          title: "About Tobi",
          angle: 90,
          tilt: "1.4deg",
          placeholder: "Ask how Tobi was built or about the RAG stack...",
          tobiLine:
            "Welcome to my technical blueprint! Every detail of my 3072-dim RAG pipeline, ChromaDB store, and Gemma 4 31B engine is sketched above.",
        },
        {
          id: "skills",
          title: "Skills",
          angle: 150,
          tilt: "-1.9deg",
          placeholder: "Ask about any domain (or click a paper tag)...",
          tobiLine:
            "17 advanced domains—from Multi-Object Tracking and VLM/LLMs to WAF Bypass and Model Quantization. Click any tag!",
        },
        {
          id: "contact",
          title: "Contact",
          angle: 210,
          tilt: "2deg",
          placeholder: "Ask Tobi for contact links or profiles...",
          tobiLine:
            "Direct notes to reach Barış Atay himself! Click the email note to copy it or jump straight to his profiles.",
        },
      ],
    },
  };

  const SKILLS_LIST = [
    "Computer Vision",
    "Deep Learning",
    "Machine Learning",
    "Multi-Object Tracking",
    "Image Processing",
    "3D Data Processing",
    "Time Series",
    "VLMs",
    "LLMs",
    "ALMs",
    "Data Science",
    "Web Scraping",
    "Anti-Bot Systems",
    "LLM Orchestration & Structured Extraction",
    "AI Agents & Automation Workflows",
    "Browser & TLS Fingerprinting, WAF Bypass",
    "Model Quantization & Inference Optimization",
  ];

  // DOM referansları
  const worldEl = document.getElementById("world");
  const svgEl = document.getElementById("constellation-svg");
  const tetherGroupEl = document.getElementById("tether-lines");
  const orbitalContainer = document.getElementById("orbital-nodes");
  const stationsContainer = document.getElementById("spatial-stations");
  const vectorReturnBtn = document.getElementById("vector-return-btn");
  const btnLang = document.getElementById("btn-lang");
  const presenceEl = document.getElementById("tobi-presence");
  const tobiTitleEl = document.getElementById("tobi-title");
  const tobiOutputEl = document.getElementById("tobi-output");
  const tobiPulseEl = document.getElementById("tobi-pulse");
  const tobiFormEl = document.getElementById("tobi-form");
  const tobiInputEl = document.getElementById("tobi-input");

  const STATION_DISTANCE = 2200;

  function getOrbitRadii() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w < 768) {
      // Mobil / dar ekranlarda yan etiketlerin taşmaması için ekrana sığan eliptik/kompakt yörünge
      const rx = Math.max(132, Math.min(200, Math.round(w * 0.36)));
      const ry = Math.max(175, Math.min(245, Math.round(h * 0.32)));
      return { rx, ry, r: Math.round((rx + ry) / 2) };
    }
    const r = Math.min(345, Math.max(230, Math.round(Math.min(w * 0.31, h * 0.36))));
    return { rx: r, ry: r, r };
  }

  function syncSvgRings(radii) {
    const { rx, ry, r } = radii;
    const setR = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute("r", String(val));
    };
    setR("ring-main", r);
    setR("ring-highlight", r);
    setR("ring-inner", Math.round(r * 0.84));
    const outerR = Math.round(r * 1.13);
    setR("ring-outer", outerR);

    const d1 = document.getElementById("orbiter-doodle-1");
    const d2 = document.getElementById("orbiter-doodle-2");
    if (d1) d1.setAttribute("x", String(outerR));
    if (d2) d2.setAttribute("x", String(-outerR));

    // Dar dikey telefonlarda SVG çemberini de orantılı sıkıştır
    if (svgEl) {
      const sx = (rx / r).toFixed(3);
      const sy = (ry / r).toFixed(3);
      svgEl.style.transform = `scale(${sx}, ${sy})`;
    }
  }

  function polarToXY(angleDeg, radiusX, radiusY = radiusX) {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: Math.round(Math.cos(rad) * radiusX),
      y: Math.round(Math.sin(rad) * radiusY),
    };
  }

  function appendChatEntry(role, initialText = "") {
    const entry = { role, text: initialText };
    chatMessages.push(entry);

    const div = document.createElement("div");
    div.className = `chat-entry ${role}`;
    if (role === "tobi") {
      const badge = document.createElement("span");
      badge.className = "chat-entry-role";
      badge.textContent = "Tobi:";
      const bodySpan = document.createElement("span");
      bodySpan.textContent = initialText;
      div.appendChild(badge);
      div.appendChild(bodySpan);
      tobiOutputEl.appendChild(div);
      tobiOutputEl.scrollTop = tobiOutputEl.scrollHeight;
      return {
        entry,
        setText(val) {
          entry.text = val;
          bodySpan.textContent = val;
          tobiOutputEl.scrollTop = tobiOutputEl.scrollHeight;
        },
      };
    }

    div.textContent = initialText;
    tobiOutputEl.appendChild(div);
    tobiOutputEl.scrollTop = tobiOutputEl.scrollHeight;
    return {
      entry,
      setText(val) {
        entry.text = val;
        div.textContent = val;
        tobiOutputEl.scrollTop = tobiOutputEl.scrollHeight;
      },
    };
  }

  function tobiSay(text, recordInMemory = false) {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    if (typewriterTimer) {
      clearInterval(typewriterTimer);
      typewriterTimer = null;
    }

    const row = appendChatEntry("tobi", "");
    tobiPulseEl.classList.add("speaking");

    let idx = 0;
    const step = Math.max(1, Math.ceil(text.length / 75));
    typewriterTimer = setInterval(() => {
      idx += step;
      row.setText(text.slice(0, idx));
      if (idx >= text.length) {
        clearInterval(typewriterTimer);
        typewriterTimer = null;
        tobiPulseEl.classList.remove("speaking");
        if (recordInMemory) {
          llmHistory.push({ role: "model", text });
        }
      }
    }, 16);
  }

  function buildStationInnerHTML(node) {
    const isTR = currentLang === "tr";

    if (node.id === "about") {
      return `
        <div class="station-header">
          <h2 class="station-title">${node.title}</h2>
        </div>
        <div class="grid-2">
          <div class="info-card" style="--card-tint: #e2cc8e; --card-tilt: -1deg;" data-say="${
            isTR
              ? "2001 Ankara doğumlu, Burdur'da yazılım mühendisliği lisansını 2026'da tamamladı. Yazılımın her dalına hükmeden gerçek bir polimat!"
              : "Born in 2001 in Ankara, graduated in Software Engineering in Burdur in 2026—curious about every single branch of software!"
          }">
            <h3>✎ ${isTR ? "Yazılım Mühendisi & Eğitim" : "Software Engineer & Education"}</h3>
            <p>${
              isTR
                ? "2001 doğumlu (25 yaşında), Ankara'da doğup büyüdü ve Ankara'da yaşıyor. Yazılım mühendisliği lisans eğitimini 2026 yılında Burdur'da tamamladı. Yazılım alanının her dalına meraklı."
                : "Born in 2001 (age 25), raised and living in Ankara, Turkey. Completed his B.Sc. in Software Engineering in Burdur in 2026, passionate across every discipline of software."
            }</p>
          </div>
          <div class="info-card" style="--card-tint: #c4d3be; --card-tilt: 1.2deg;" data-say="${
            isTR
              ? "Kod yazmak yetmemiş, gitar ve baterinin başına geçip Spotify'a 4 şarkı bırakmış! Sanat ve mühendisliğin zirvesi."
              : "Beyond software, he masters both guitar and drums with 4 original tracks streaming on Spotify!"
          }">
            <h3>♪ ${isTR ? "Müzisyen Kimliği (Gitar & Bateri)" : "Musician (Guitar & Drums)"}</h3>
            <p>${
              isTR
                ? "Yazılımın dışında bir müzisyen. Gitar ve bateri enstrümanlarına hakim; Spotify üzerinde yayınlanmış 4 şarkısı bulunuyor."
                : "An accomplished musician playing guitar and drums, with 4 tracks available on Spotify."
            }</p>
            <div style="margin-top: 10px;">
              <a class="ext-link" href="https://open.spotify.com/intl-tr/artist/7dWJ7723iDad5CEdMOfufW?si=8BRdDTiuQaqCeTqw-WC8qQ" target="_blank" rel="noopener">Spotify ↗</a>
            </div>
          </div>
        </div>
      `;
    }

    if (node.id === "projects") {
      const projects = DATA[currentLang].projects;
      const cardsHtml = projects
        .map((p, i) => {
          const statsHtml = p.stats.map((s) => `<span class="stat-pill">${s}</span>`).join("");
          const techHtml = p.tech.map((t) => `<span class="tech-tag" data-ask-tech="${t}" data-proj-idx="${i}">${t}</span>`).join("");
          return `
            <article
              class="scattered-project-box ${i === currentProjectIndex ? "focused" : ""}"
              data-proj-box="${i}"
              style="--box-bg: ${p.bg}; --box-tilt: ${p.tilt}; --box-shift: ${p.shift}; --tape-tilt: ${p.tapeTilt};"
            >
              <div class="project-top">
                <h3>${p.name}</h3>
                <a class="ext-link" href="${p.url}" target="_blank" rel="noopener">GitHub ↗</a>
              </div>
              <p class="project-desc">${p.desc}</p>
              <div class="stat-row">${statsHtml}</div>
              <div class="tag-cloud">${techHtml}</div>
            </article>
          `;
        })
        .join("");

      return `<div class="scattered-projects-canvas">${cardsHtml}</div>`;
    }

    if (node.id === "experience") {
      return `
        <div class="station-header">
          <h2 class="station-title">Wellztech Bilişim // ${isTR ? "Bilgisayarlı Görü Stajyeri" : "Computer Vision Intern"}</h2>
          <span class="stat-pill">${isTR ? "Ocak 2026 – Haziran 2026 • ODTÜ Teknokent, Ankara" : "Jan 2026 – Jun 2026 • METU Technopark, Ankara"}</span>
        </div>
        <ul class="bullet-list">
          <li>${
            isTR
              ? "Ahır hayvanlarının takibi ve kontrolü için kamera görüntülerinden alınan verileri Roboflow üzerinden etiketleyip segmentasyon için YOLO modeli eğitti."
              : "Labeled livestock camera datasets via Roboflow and trained YOLO segmentation models for automated monitoring."
          }</li>
          <li>${
            isTR
              ? "Nesne takibi ve sınıflandırılması için canlı proje üzerinde ByteTrack, YOLO ve ROI algoritmaları üzerinde çalıştı; Agentic AI uygulamaları geliştirmeye odaklandı."
              : "Worked on live pipelines combining ByteTrack, YOLO, and ROI algorithms for tracking & classification, plus Agentic AI applications."
          }</li>
          <li>${
            isTR
              ? "Segmentasyon modeli üzerinde geliştirmeler yaparak değerlendirme metriklerinde iyileştirme sağladı."
              : "Delivered metric improvements through iterative segmentation model enhancements."
          }</li>
        </ul>
        <div class="tag-cloud" style="margin-top: 14px;">
          ${["YOLO", "Roboflow", "ByteTrack", "BoT-SORT", "OC-SORT", "StrongSORT", "DeepSORT", "SORT", "ROI", "Agentic AI", "Google Colab"]
            .map((t) => `<span class="tech-tag" data-ask-tech="${t}">${t}</span>`)
            .join("")}
        </div>
      `;
    }

    if (node.id === "tobi") {
      return `
        <div class="station-header">
          <h2 class="station-title">${isTR ? "Tobi Hakkında: RAG Mimarisi & Teknik Altyapı" : "About Tobi: RAG Architecture & Engineering"}</h2>
          <span class="stat-pill">${isTR ? "33 Chunk • 3072-Boyut Vektör • Gemma 4 31B" : "33 Chunks • 3072-Dim Vectors • Gemma 4 31B"}</span>
        </div>
        <div class="grid-2">
          <div class="info-card" style="--card-tint: #e2cc8e; --card-tilt: -1deg;" data-say="${
            isTR
              ? "Sıradan sıkıcı bir bot olmak yerine sarkastik dalkavukluk ve sıfır halüsinasyon kurallarıyla tasarlandım; ismim de Barış'ın kedisi Tobi'den geliyor!"
              : "Engineered with an ironic sycophant persona, strict zero-hallucination guardrails, and named after Barış's cat Tobi!"
          }">
            <h3>1. ${isTR ? "Tasarım Fikri & Persona Mimarisi" : "1. Concept & Persona Guardrails"}</h3>
            <p>${
              isTR
                ? "İsmini Barış'ın kedisi Tobi'den alan bu asistan; klasik kurumsal botlar yerine sarkastik derecede övücü bir karakterle, sıfır halüsinasyon kuralıyla ve kapsam dışı sorularda devreye giren 15 TR / 15 EN guardrail repliğiyle tasarlandı."
                : "Named after Barış's cat Tobi, this assistant uses an ironic sycophant persona paired with strict zero-hallucination rules and 15 TR / 15 EN out-of-scope refusal guardrails."
            }</p>
          </div>
          <div class="info-card" style="--card-tint: #c4d3be; --card-tilt: 1deg;" data-say="${
            isTR
              ? "Markdown dosyaları rastgele karakter sayısına göre değil, başlık hiyerarşisine göre 33 akıllı parçaya bölündü; her parçanın başında üst başlık yolu yazılı!"
              : "Instead of naive character slicing, MarkdownHeaderTextSplitter carves 5 docs into 33 context-prefixed semantic chunks!"
          }">
            <h3>2. ${isTR ? "Bağlamsal Chunking (Veri Parçalama)" : "2. Contextual Markdown Chunking"}</h3>
            <p>${
              isTR
                ? "<code>MarkdownHeaderTextSplitter</code> ile 5 adet <code>.md</code> dosyası (<code>#</code>→<code>####</code>) anlamsal bütünlüğü bozulmadan <strong>33 chunk</strong>'a bölündü. Anlam sulanmasını önlemek için her parçanın başına <code>[Kategori > Başlık > Alt Başlık]</code> bağlam yolu eklendi."
                : "<code>MarkdownHeaderTextSplitter</code> splits 5 structured <code>.md</code> files across <code>#</code>→<code>####</code> into <strong>33 semantic chunks</strong>, prepending <code>[Category > Header > Subheader]</code> context paths to prevent semantic dilution."
            }</p>
          </div>
          <div class="info-card" style="--card-tint: #c2cfd9; --card-tilt: 0.9deg;" data-say="${
            isTR
              ? "Tam 3072 boyutlu gemini-embedding-001 uzayında Kosinüs Benzerliği araması yapıyoruz! Türkçe notları İngilizce soruyla bile şak diye yakalıyorum."
              : "3072-dimensional gemini-embedding-001 vectors with asymmetric task types and ChromaDB cosine HNSW search!"
          }">
            <h3>3. ${isTR ? "3072-Boyutlu Embedding & ChromaDB" : "3. 3072-Dim Embeddings & ChromaDB"}</h3>
            <p>${
              isTR
                ? "Google <code>gemini-embedding-001</code> ile dokümanlar <code>RETRIEVAL_DOCUMENT</code>, sorular <code>RETRIEVAL_QUERY</code> görev tipiyle <strong>3072 boyutlu</strong> vektörlere çevriliyor. <strong>ChromaDB</strong> (<code>cosine</code> uzayı), <code>MIN_SIMILARITY = 0.58</code> gürültü barajı ve aktif sayfa zenginleştirmesi kullanılıyor."
                : "Powered by <code>gemini-embedding-001</code> (<strong>3072-dim</strong>) using asymmetric <code>RETRIEVAL_DOCUMENT</code> & <code>RETRIEVAL_QUERY</code> tasks, stored in <strong>ChromaDB</strong> (cosine HNSW) with a <code>0.58</code> noise threshold & section-aware queries."
            }</p>
          </div>
          <div class="info-card" style="--card-tint: #dec2a8; --card-tilt: -1.1deg;" data-say="${
            isTR
              ? "Gemma 4 31B beynim thinking gecikmesi kapalı şekilde Flask SSE üzerinden kelime kelime akıyor; yoğunluk olursa 26B ve Flash modellerine anında vites atıyorum!"
              : "Gemma 4 31B streams live via Flask SSE with thinking disabled, backed by automatic 26B & Flash failover and IP rate limiting!"
          }">
            <h3>4. ${isTR ? "Gemma 4 31B, Canlı SSE & Güvenlik" : "4. Gemma 4 31B, Live SSE & Security"}</h3>
            <p>${
              isTR
                ? "Birincil LLM <strong>Gemma 4 31B</strong> (<code>thinkingLevel: MINIMAL</code>); anlık 503 yoğunluğunda otomatik <code>gemma-4-26b-a4b-it</code> → <code>gemini-2.5-flash</code> yedek zinciri devreye girer. Python <strong>Flask + httpx SSE</strong> ile canlı akış, IP Rate Limit (15/dk) ve <code>.env</code> izolasyonu içerir."
                : "Primary LLM is <strong>Gemma 4 31B</strong> (<code>thinkingLevel: MINIMAL</code>) with automatic <code>26B</code> → <code>2.5-flash</code> failover, streamed token-by-token over Python <strong>Flask + httpx SSE</strong> with IP rate-limiting (15/min)."
            }</p>
          </div>
        </div>
        <div class="tag-cloud" style="margin-top: 14px;">
          ${[
            "Gemma 4 31B",
            "gemini-embedding-001 (3072-Dim)",
            "ChromaDB (Cosine)",
            "MarkdownHeaderTextSplitter",
            "Contextual Chunking",
            "Flask SSE Streaming",
            "Cross-Lingual TR/EN",
            "IP Rate Limiting",
          ]
            .map((t) => `<span class="tech-tag" data-ask-tobi-tech="${t}">${t}</span>`)
            .join("")}
        </div>
      `;
    }

    if (node.id === "skills") {
      return `
        <div class="station-header">
          <h2 class="station-title">${node.title}</h2>
        </div>
        <div class="tag-cloud">
          ${SKILLS_LIST.map((s) => `<span class="tech-tag" data-skill="${s}">${s}</span>`).join("")}
        </div>
      `;
    }

    if (node.id === "contact") {
      return `
        <div class="station-header">
          <h2 class="station-title">${node.title}</h2>
        </div>
        <div class="grid-2">
          <div class="info-card" id="copy-email-card" style="--card-tint: #e2cc8e; --card-tilt: -1deg;">
            <h3>✉ E-Posta (${isTR ? "Kopyalamak İçin Tıkla" : "Click to Copy"})</h3>
            <p>thebarisatay@gmail.com</p>
          </div>
          <a class="info-card" href="https://github.com/barisatayy" target="_blank" rel="noopener" style="text-decoration: none; --card-tint: #c2cfd9; --card-tilt: 1.1deg;">
            <h3>GitHub ↗</h3>
            <p>github.com/barisatayy</p>
          </a>
          <a class="info-card" href="https://www.linkedin.com/in/barisatayy/" target="_blank" rel="noopener" style="text-decoration: none; --card-tint: #c4d3be; --card-tilt: 0.8deg;">
            <h3>LinkedIn ↗</h3>
            <p>linkedin.com/in/barisatayy</p>
          </a>
          <a class="info-card" href="https://open.spotify.com/intl-tr/artist/7dWJ7723iDad5CEdMOfufW?si=8BRdDTiuQaqCeTqw-WC8qQ" target="_blank" rel="noopener" style="text-decoration: none; --card-tint: #dec2a8; --card-tilt: -1.1deg;">
            <h3>Spotify ↗</h3>
            <p>${isTR ? "4 Orijinal Şarkı • Sanatçı Profili" : "4 Original Releases • Artist Profile"}</p>
          </a>
        </div>
      `;
    }
    return "";
  }

  function renderUniverse(revealImmediately = false) {
    const langPack = DATA[currentLang];
    const radii = getOrbitRadii();
    syncSvgRings(radii);

    orbitalContainer.innerHTML = "";
    stationsContainer.innerHTML = "";
    tetherGroupEl.innerHTML = "";

    langPack.nodes.forEach((node, idx) => {
      const orbitPos = polarToXY(node.angle, radii.rx, radii.ry);
      const stationPos = polarToXY(node.angle, STATION_DISTANCE);

      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", "0");
      line.setAttribute("y1", "0");
      line.setAttribute("x2", String(stationPos.x));
      line.setAttribute("y2", String(stationPos.y));
      line.setAttribute("class", `tether-line ${currentStationId === node.id ? "active" : ""}`);
      line.dataset.tetherId = node.id;
      tetherGroupEl.appendChild(line);

      // Çember üzerindeki el çizimi kağıt düğüm (Sadece sayfa adı!)
      const nodeBtn = document.createElement("button");
      nodeBtn.type = "button";
      nodeBtn.className = `orbit-node ${revealImmediately ? "revealed" : ""}`;
      nodeBtn.style.left = `${orbitPos.x}px`;
      nodeBtn.style.top = `${orbitPos.y}px`;
      nodeBtn.style.setProperty("--node-tilt", node.tilt || "0deg");
      nodeBtn.style.setProperty("--float-delay", `${idx * -0.7}s`);
      nodeBtn.innerHTML = `<span class="node-title">${node.title}</span>`;
      nodeBtn.addEventListener("mouseenter", () => line.classList.add("preview"));
      nodeBtn.addEventListener("mouseleave", () => line.classList.remove("preview"));
      nodeBtn.addEventListener("click", () => navigateToStation(node.id));
      orbitalContainer.appendChild(nodeBtn);

      // Uzaydaki Defter Bölümü (Projeler için scattered-station sınıfı)
      const stationEl = document.createElement("section");
      const extraCls = node.id === "projects" ? "scattered-station" : "";
      stationEl.className = `station ${extraCls} ${currentStationId === node.id ? "active" : ""}`.trim();
      stationEl.dataset.stationId = node.id;
      stationEl.style.left = `${stationPos.x}px`;
      stationEl.style.top = `${stationPos.y}px`;
      stationEl.innerHTML = buildStationInnerHTML(node);
      bindStationInteractions(stationEl, node);
      stationsContainer.appendChild(stationEl);

      if (!revealImmediately) {
        setTimeout(() => {
          nodeBtn.classList.add("revealed");
        }, 1250 + idx * 95);
      }
    });
  }

  function bindStationInteractions(stationEl, node) {
    stationEl.querySelectorAll(".info-card[data-say]").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest("a")) return;
        tobiSay(card.dataset.say);
      });
    });

    // Dağınık proje kutularına tıklama
    stationEl.querySelectorAll("[data-proj-box]").forEach((box) => {
      box.addEventListener("click", (e) => {
        if (e.target.closest("a") || e.target.closest("[data-ask-tech]")) return;
        currentProjectIndex = Number(box.dataset.projBox);
        stationEl.querySelectorAll("[data-proj-box]").forEach((b) => {
          b.classList.toggle("focused", Number(b.dataset.projBox) === currentProjectIndex);
        });
        const proj = DATA[currentLang].projects[currentProjectIndex];
        tobiTitleEl.textContent = `${DATA[currentLang].tobiName} · ${proj.short}`;
        tobiSay(proj.tobiLine);
      });
    });

    stationEl.querySelectorAll("[data-ask-tech]").forEach((tag) => {
      tag.addEventListener("click", (e) => {
        e.stopPropagation();
        if (tag.dataset.projIdx !== undefined) {
          currentProjectIndex = Number(tag.dataset.projIdx);
        }
        const tech = tag.dataset.askTech;
        const q =
          currentLang === "tr"
            ? `Barış burada ${tech} teknolojisini nasıl kullandı?`
            : `How did Baris use ${tech} here?`;
        askTobiBackend(q);
      });
    });

    stationEl.querySelectorAll("[data-ask-tobi-tech]").forEach((tag) => {
      tag.addEventListener("click", () => {
        const item = tag.dataset.askTobiTech;
        const q =
          currentLang === "tr"
            ? `Tobi sisteminde ${item} ne işe yarıyor, detaylandırır mısın?`
            : `How does ${item} work inside Tobi's architecture?`;
        askTobiBackend(q);
      });
    });

    stationEl.querySelectorAll("[data-skill]").forEach((tag) => {
      tag.addEventListener("click", () => {
        const skill = tag.dataset.skill;
        const q =
          currentLang === "tr"
            ? `Barış'ın ${skill} alanındaki çalışmaları neler?`
            : `What are Baris's projects or work in ${skill}?`;
        askTobiBackend(q);
      });
    });

    const mailCard = stationEl.querySelector("#copy-email-card");
    if (mailCard) {
      mailCard.addEventListener("click", () => {
        navigator.clipboard?.writeText("thebarisatay@gmail.com");
        tobiSay(DATA[currentLang].copiedMail);
      });
    }
  }

  // Geri dönüş tuşunu tam geldiğimiz kalem rotası vektörü üzerine yerleştirir
  function positionVectorReturnButton(node, stationEl) {
    const stationPos = polarToXY(node.angle, STATION_DISTANCE);
    const returnAngleDeg = node.angle + 180;
    const rad = (returnAngleDeg * Math.PI) / 180;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad);

    const hw = (stationEl ? stationEl.offsetWidth : 780) / 2;
    const hh = (stationEl ? stationEl.offsetHeight : 290) / 2;
    const tx = Math.abs(ux) > 0.001 ? hw / Math.abs(ux) : Infinity;
    const ty = Math.abs(uy) > 0.001 ? hh / Math.abs(uy) : Infinity;
    let dist = Math.min(tx, ty) + 44;

    const yShift = Math.min(96, Math.max(58, Math.round(window.innerHeight * 0.11)));
    const maxScreenX = window.innerWidth / 2 - 34;
    const maxScreenDown = window.innerHeight / 2 + yShift - 185;
    const maxScreenUp = window.innerHeight / 2 - yShift - 34;

    if (Math.abs(ux) > 0.001) {
      dist = Math.min(dist, maxScreenX / Math.abs(ux));
    }
    if (uy > 0.001) {
      dist = Math.min(dist, Math.max(hh + 28, maxScreenDown) / uy);
    } else if (uy < -0.001) {
      dist = Math.min(dist, maxScreenUp / Math.abs(uy));
    }

    const bx = Math.round(stationPos.x + ux * dist);
    const by = Math.round(stationPos.y + uy * dist);

    vectorReturnBtn.hidden = false;
    vectorReturnBtn.style.left = `${bx}px`;
    vectorReturnBtn.style.top = `${by}px`;
    vectorReturnBtn.style.setProperty("--return-angle", `${returnAngleDeg}deg`);
    vectorReturnBtn.style.setProperty("--pull-x", `${(ux * 5).toFixed(1)}px`);
    vectorReturnBtn.style.setProperty("--pull-y", `${(uy * 5).toFixed(1)}px`);
    vectorReturnBtn.classList.add("active");
  }

  function navigateToStation(targetId) {
    const langPack = DATA[currentLang];
    currentStationId = targetId;

    document.querySelectorAll(".station").forEach((el) => {
      el.classList.toggle("active", el.dataset.stationId === targetId);
    });
    document.querySelectorAll(".tether-line").forEach((el) => {
      el.classList.toggle("active", el.dataset.tetherId === targetId);
    });

    if (targetId === "hub") {
      worldEl.style.transform = "translate3d(0px, 0px, 0) scale(1)";
      camera.targetX = 0;
      camera.targetY = 0;
      vectorReturnBtn.classList.remove("active");
      vectorReturnBtn.hidden = true;

      presenceEl.classList.remove("station-mode");
      presenceEl.classList.add("hub-mode");
      tobiTitleEl.textContent = langPack.tobiName;
      tobiInputEl.placeholder = langPack.placeholderHub;
      tobiOutputEl.scrollTop = tobiOutputEl.scrollHeight;
      requestCanvasDraw();
      return;
    }

    const node = langPack.nodes.find((n) => n.id === targetId);
    if (!node) return;

    const pos = polarToXY(node.angle, STATION_DISTANCE);
    const yShift = Math.min(96, Math.max(58, Math.round(window.innerHeight * 0.11)));
    worldEl.style.transform = `translate3d(${-pos.x}px, ${-pos.y - yShift}px, 0) scale(1)`;
    camera.targetX = pos.x;
    camera.targetY = pos.y;
    requestCanvasDraw();

    const activeStationEl = document.querySelector(`.station[data-station-id="${targetId}"]`);
    positionVectorReturnButton(node, activeStationEl);

    presenceEl.classList.remove("hub-mode");
    presenceEl.classList.add("station-mode");

    const isFirstVisit = !visitedStations.has(targetId);
    visitedStations.add(targetId);

    if (targetId === "projects" && currentProjectIndex >= 0) {
      const proj = langPack.projects[currentProjectIndex];
      tobiTitleEl.textContent = `${langPack.tobiName} · ${proj.short}`;
      if (isFirstVisit) tobiSay(proj.tobiLine);
    } else {
      tobiTitleEl.textContent = `${langPack.tobiName} · ${node.title}`;
      if (isFirstVisit) tobiSay(node.tobiLine);
    }

    tobiOutputEl.scrollTop = tobiOutputEl.scrollHeight;
    tobiInputEl.placeholder = node.placeholder;
  }

  function getActiveSectionContextLabel() {
    const langPack = DATA.tr;
    if (currentStationId === "hub") return "Merkez";
    if (currentStationId === "projects") {
      if (currentProjectIndex >= 0) {
        return `Projelerim > ${langPack.projects[currentProjectIndex].name}`;
      }
      return "Projelerim";
    }
    if (currentStationId === "tobi") {
      return "Tobi Hakkında";
    }
    const found = langPack.nodes.find((n) => n.id === currentStationId);
    return found ? found.title : "Merkez";
  }

  async function askTobiBackend(questionText) {
    const q = questionText.trim();
    if (!q) return;

    if (activeAbortController) {
      activeAbortController.abort();
    }
    if (typewriterTimer) {
      clearInterval(typewriterTimer);
      typewriterTimer = null;
    }

    const controller = new AbortController();
    activeAbortController = controller;

    tobiInputEl.value = "";
    appendChatEntry("user", q);
    const tobiRow = appendChatEntry("tobi", DATA[currentLang].thinking);
    tobiPulseEl.classList.add("speaking");

    const historySnapshot = llmHistory.slice(-10);

    try {
      const resp = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          section: getActiveSectionContextLabel(),
          lang: currentLang,
          history: historySnapshot,
        }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        tobiRow.setText(
          errData.error ||
            (currentLang === "tr"
              ? "GPU sunucu maliyetlerini karşılayamadığımız için ufak bir hata aldık, biraz sonra tekrar dener misin?"
              : "We couldn't afford the GPU server bills, so we hit a tiny snag—please try again in a moment!")
        );
        tobiPulseEl.classList.remove("speaking");
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let firstToken = true;
      let fullAnswer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payloadStr = line.slice(6).trim();
          if (!payloadStr) continue;

          const ev = JSON.parse(payloadStr);
          if (ev.type === "token") {
            if (firstToken) {
              tobiRow.setText("");
              firstToken = false;
            }
            fullAnswer += ev.text;
            tobiRow.setText(fullAnswer);
          } else if (ev.type === "error") {
            tobiRow.setText(ev.message);
          }
        }
      }

      if (fullAnswer.trim()) {
        llmHistory.push({ role: "user", text: q });
        llmHistory.push({ role: "model", text: fullAnswer.trim() });
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        tobiRow.setText(
          currentLang === "tr"
            ? "GPU sunucu maliyetlerini karşılayamadığımız için ufak bir hata aldık, biraz sonra tekrar dener misin?"
            : "We couldn't afford the GPU server bills, so we hit a tiny snag—please try again in a moment!"
        );
      }
    } finally {
      if (activeAbortController === controller) {
        tobiPulseEl.classList.remove("speaking");
        activeAbortController = null;
      }
    }
  }

  // Arka Plan Defter Karalamaları (Sadece kamera hareket ederken çizim yapar -> mobilde %0 boşta CPU)
  function initDoodleCanvas() {
    const canvas = document.getElementById("doodle-canvas");
    const ctx = canvas.getContext("2d");
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const glyphs = ["✦", "☆", "♪", "{ }", "~", "✎", "✧", "⚡", "◦", "#"];
    const count = w < 768 ? 22 : 44;
    const doodles = Array.from({ length: count }, (_, i) => ({
      x: (Math.random() - 0.5) * 3000,
      y: (Math.random() - 0.5) * 3000,
      glyph: glyphs[i % glyphs.length],
      size: Math.floor(Math.random() * 10 + 13),
      depth: Math.random() * 0.2 + 0.06,
      rot: (Math.random() - 0.5) * 0.6,
      alpha: Math.random() * 0.1 + 0.06,
    }));

    let rafId = null;

    function drawFrame() {
      rafId = null;
      const dx = camera.targetX - camera.x;
      const dy = camera.targetY - camera.y;
      camera.x += dx * 0.08;
      camera.y += dy * 0.08;

      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (const d of doodles) {
        let sx = cx + d.x - camera.x * d.depth;
        let sy = cy + d.y - camera.y * d.depth;

        sx = ((sx % w) + w) % w;
        sy = ((sy % h) + h) % h;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(d.rot);
        ctx.font = `${d.size}px "Caveat", cursive`;
        ctx.fillStyle = `rgba(52, 42, 32, ${d.alpha})`;
        ctx.fillText(d.glyph, 0, 0);
        ctx.restore();
      }

      if (Math.abs(dx) > 0.35 || Math.abs(dy) > 0.35) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        camera.x = camera.targetX;
        camera.y = camera.targetY;
      }
    }

    requestCanvasDraw = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    window.addEventListener("resize", () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      renderUniverse(true);
      if (currentStationId !== "hub") {
        const node = DATA[currentLang].nodes.find((n) => n.id === currentStationId);
        const activeStationEl = document.querySelector(`.station[data-station-id="${currentStationId}"]`);
        if (node) positionVectorReturnButton(node, activeStationEl);
      }
      requestCanvasDraw();
    });

    requestCanvasDraw();
  }

  vectorReturnBtn.addEventListener("click", () => navigateToStation("hub"));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && currentStationId !== "hub") {
      navigateToStation("hub");
    }
  });

  btnLang.addEventListener("click", () => {
    currentLang = currentLang === "tr" ? "en" : "tr";
    document.getElementById("lang-tr").classList.toggle("active", currentLang === "tr");
    document.getElementById("lang-en").classList.toggle("active", currentLang === "en");
    renderUniverse(true);
    navigateToStation(currentStationId);
  });

  tobiFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    askTobiBackend(tobiInputEl.value);
  });

  // Açılış Koreografisi
  initDoodleCanvas();
  renderUniverse(false);

  setTimeout(() => {
    presenceEl.classList.add("visible");
    tobiTitleEl.textContent = DATA[currentLang].tobiName;
    tobiInputEl.placeholder = DATA[currentLang].placeholderHub;
    tobiSay(DATA[currentLang].hubIntro);
  }, 250);

  setTimeout(() => {
    svgEl.classList.add("visible");
  }, 1100);
})();
