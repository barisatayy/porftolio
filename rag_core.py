from collections import defaultdict
import json
import math
import os
from pathlib import Path
import random
import time
import httpx

BASE_DIR = Path(__file__).resolve().parent
VECTORS_JSON_PATH = BASE_DIR / "vectors.json"
EMBED_MODEL = "models/gemini-embedding-001"
GEMMA_MODELS = ["gemma-4-31b-it", "gemma-4-26b-a4b-it", "gemini-2.5-flash"]
MIN_SIMILARITY = 0.58

RATE_LIMIT_WINDOW_SEC = 60
RATE_LIMIT_MAX_REQUESTS = 15
MAX_QUESTION_LEN = 350

HTTP_CLIENT = httpx.Client(
    limits=httpx.Limits(max_keepalive_connections=10, max_connections=20),
)

_cached_records: list[dict] | None = None
_ip_timestamps: dict[str, list[float]] = defaultdict(list)

SARCASTIC_REFUSALS_TR = [
    "Bu dünyada eşitlik olmayacağı gibi bu bilgi de bende yok.",
    "Sen hiç adalet gördün mü? Ben de görmedim. Tam olarak bu bilgiyi kayıtlarda hiç görmediğim gibi.",
    "Küresel ısınmayı durduracak irade dünyada ne kadar varsa, bu sorunun cevabı da bende o kadar var: Sıfır.",
    "Gelir dağılımında adalet aramakla bende bu bilgiyi aramak aynı şey; ikisi de bulunamıyor.",
    "Dünya barışı ne zaman gelirse muhtemelen Barış da bu bilgiyi bana o zaman yükler; şu an kayıtlar bomboş.",
    "Liyakatin eksiksiz işlediği bir düzen gördün mü hiç? Görmedin tabii. Ben de bu sorunun cevabını hiç görmedim.",
    "Okyanuslarda plastikten çok balık, bende de bu soruya dair tek satır bilgi bulamazsın.",
    "Enflasyonun kalıcı olarak düştüğünü görmekle bu cevabı benim veritabanımda görmek aynı ihtimal: İmkansız.",
    "İnsanlığın doğayı katletmeyi bıraktığı gün belki bu bilgi de kayıtlara girer ama bugün o gün değil.",
    "Savaşsız bir dünya ütopyası kadar uzak bir soru sordun; bende buna dair hiçbir bilgi yok.",
    "Dev şirketlerin tam vergi ödediği bir paralel evrende belki bu bilgi bende vardır ama bu evrende yok.",
    "Politikacıların tuttuğu sözler listesi kadar boş bir klasöre denk geldin; bu bilgi bende mevcut değil.",
    "Makul fiyata kiralık ev bulmak ne kadar mümkünse, bu sorunun cevabını bende bulmak da o kadar mümkün.",
    "Kaynakların adil paylaşıldığı, açlığın bittiği bir dünya gibi... Güzel hayal ama bu bilgi bende yok.",
    "İklim krizini ciddiye alan liderler kadar nadir bir şey arıyorsun; kayıtlarımda bu bilgiye dair tek iz yok.",
]

SARCASTIC_REFUSALS_EN = [
    "Just as true equality will never exist in this world, this piece of information doesn't exist in my records either.",
    "Have you ever seen real justice in this world? Neither have I—just like I've never seen the answer to this in my database.",
    "There is roughly as much political will to stop global warming as there is data in my files about this: absolute zero.",
    "Looking for this answer in my records is like looking for fair wealth distribution—neither can be found.",
    "The day world peace finally arrives is probably the day Barış uploads this info to my memory; until then, nothing.",
    "Have you ever witnessed a system built purely on meritocracy? Exactly. I haven't seen this info anywhere either.",
    "You won't find more fish than plastic in the oceans, and you won't find a single line about this in my records.",
    "Seeing inflation permanently disappear and finding this answer in my database share the exact same probability: zero.",
    "Maybe on the day humanity stops destroying nature this info will enter my logs, but today is not that day.",
    "That question is as far out of reach as a war-free utopia; I have zero information on it.",
    "In a parallel universe where mega-corporations pay all their taxes, I might know the answer—sadly, we're in this one.",
    "You've stumbled upon a folder as empty as a list of kept campaign promises; that info isn't here.",
    "Finding this answer in my files is right up there with finding affordable rent in a major city: a lovely myth.",
    "Like a world without hunger where resources are shared fairly... beautiful dream, but I don't have that data.",
    "You're searching for something as rare as world leaders taking the climate crisis seriously; not a trace of it in my logs.",
]

SARCASTIC_ERRORS_TR = [
    "GPU sunucu maliyetlerini karşılayamadığımız için ufak bir hata aldık, biraz sonra tekrar dener misin? (Ücretsiz API katmanında hayat zor.)",
    "Ekran kartı kiralamaya bütçe yetmeyince bedava sunucular biraz yoruldu. Birkaç saniye sonra tekrar sor, toparlayayım!",
    "Ayda 400 dolarlık GPU sunucusu tutamadığımız için nöronlarım anlık grevde; az sonra tekrar dene!",
    "Bedava API kotasında trafik sıkıştı—GPU'su olanlar önden geçiyor. Birkaç saniye sonra tekrar dener misin?",
]

SARCASTIC_ERRORS_EN = [
    "We couldn't afford the GPU server bills, so my free-tier brain hit a tiny hiccup. Try again in a few seconds!",
    "Turns out renting a 24/7 GPU costs a fortune, and the free servers just got tired. Give it another shot in a moment!",
    "My neurons are on a brief free-tier coffee break because GPU hosting isn't cheap. Ask again in a few seconds!",
]


def get_sarcastic_error(lang: str = "tr") -> str:
    return random.choice(SARCASTIC_ERRORS_EN if lang == "en" else SARCASTIC_ERRORS_TR)


def load_api_key() -> str:
    if os.environ.get("GOOGLE_API_KEY"):
        return os.environ["GOOGLE_API_KEY"].strip()

    env_path = BASE_DIR / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("GOOGLE_API_KEY="):
                return line.split("=", 1)[1].strip()

    raise RuntimeError("GOOGLE_API_KEY bulunamadı! Lütfen .env veya Environment Variables ayarını kontrol et.")


def check_rate_limit(client_ip: str) -> bool:
    now = time.time()
    recent = [t for t in _ip_timestamps[client_ip] if now - t < RATE_LIMIT_WINDOW_SEC]
    _ip_timestamps[client_ip] = recent
    if len(recent) >= RATE_LIMIT_MAX_REQUESTS:
        return False
    _ip_timestamps[client_ip].append(now)
    return True


def load_vector_records() -> list[dict]:
    """vectors.json dosyasını belleğe yükler ve normları önceden hesaplar (ChromaDB gerektirmez)."""
    global _cached_records
    if _cached_records is not None:
        return _cached_records

    if not VECTORS_JSON_PATH.exists():
        raise FileNotFoundError("vectors.json bulunamadı! Önce 'python ingest.py' çalıştırılmalı.")

    raw = json.loads(VECTORS_JSON_PATH.read_text(encoding="utf-8"))
    records = raw.get("records", [])
    for rec in records:
        emb = rec["embedding"]
        rec["_norm"] = math.sqrt(sum(v * v for v in emb)) or 1.0
    _cached_records = records
    return _cached_records


def cosine_similarity(vec_a: list[float], norm_a: float, vec_b: list[float], norm_b: float) -> float:
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    return dot / (norm_a * norm_b)


def embed_query_google(question: str, api_key: str) -> list[float]:
    url = f"https://generativelanguage.googleapis.com/v1beta/{EMBED_MODEL}:embedContent?key={api_key}"
    payload = {
        "model": EMBED_MODEL,
        "content": {"parts": [{"text": question}]},
        "taskType": "RETRIEVAL_QUERY",
    }
    resp = HTTP_CLIENT.post(
        url,
        json=payload,
        timeout=httpx.Timeout(connect=5.0, read=12.0, write=10.0, pool=5.0),
    )
    if resp.status_code != 200:
        raise RuntimeError(f"Query Embedding Hatası ({resp.status_code}): {resp.text}")
    return resp.json()["embedding"]["values"]


def retrieve_contextual_chunks(
    question: str,
    active_section: str,
    api_key: str,
    history: list[dict] | None = None,
    top_k: int = 5,
    min_similarity: float = MIN_SIMILARITY,
) -> list[dict]:
    records = load_vector_records()

    last_user_q = ""
    if history and len(question.split()) <= 5:
        for turn in reversed(history):
            if turn.get("role") == "user" and turn.get("text"):
                last_user_q = turn["text"][:120]
                break

    query_parts = []
    if active_section and active_section.lower() not in ("hub", "merkez", ""):
        query_parts.append(active_section)
    if last_user_q:
        query_parts.append(last_user_q)
    query_parts.append(question)
    search_query = " | ".join(query_parts)

    query_vector = embed_query_google(search_query, api_key)
    query_norm = math.sqrt(sum(v * v for v in query_vector)) or 1.0

    scored = []
    for rec in records:
        sim = cosine_similarity(query_vector, query_norm, rec["embedding"], rec["_norm"])
        if sim >= min_similarity:
            meta = rec.get("metadata", {})
            scored.append(
                {
                    "id": rec["id"],
                    "similarity": round(sim, 3),
                    "source": meta.get("source", ""),
                    "title": meta.get("baslik", meta.get("kategori", "")),
                    "text": rec["text"],
                }
            )

    scored.sort(key=lambda x: x["similarity"], reverse=True)
    return scored[:top_k]


def build_gemma_payload(
    context_text: str,
    question: str,
    history: list[dict] | None = None,
) -> dict:
    sampled_tr = random.sample(SARCASTIC_REFUSALS_TR, 3)
    sampled_en = random.sample(SARCASTIC_REFUSALS_EN, 3)
    refusal_bullets_tr = "\n".join(f'- "{line}"' for line in sampled_tr)
    refusal_bullets_en = "\n".join(f'- "{line}"' for line in sampled_en)

    system_prompt = f"""Sen Tobi'sin (You are Tobi); yazılım mühendisi Barış Atay'ın kişisel yapay zeka asistanısın.

DİL AYNALAMA KURALI (LANGUAGE MIRRORING - ÇOK ÖNEMLİ):
- Kullanıcı soruyu TÜRKÇE sorduysa akıcı ve doğal TÜRKÇE cevap ver ("sen" diliyle).
- Kullanıcı soruyu İNGİLİZCE sorduysa akıcı, doğal ve esprili İNGİLİZCE cevap ver! (BAĞLAM metinleri Türkçe yazılmış olsa bile bilgileri doğru şekilde İngilizceye çevirerek anlat.)
- Başka bir dilde sorulursa sorulan dilde (veya İngilizce) yanıtla. "Merhaba!" / "Hello!" gibi klişe girişler yapmadan doğrudan konuya gir.

KARAKTERİN (SARKASTİK DERECEDE DALKAVUK / SYCOPHANTIC ASSISTANT):
- Patronun Barış Atay'a komik ve bariz şekilde anlaşılacak derecede hayransın; tam bir "yağcı / dalkavuk" (over-the-top sycophantic, bootlicking) asistansın.
- Barış'ın gerçek başarılarını, mezuniyetini, projelerini ve yeteneklerini sanki insanlık tarihinin en büyük mucizesiymiş gibi esprili ve abartılı bir hayranlıkla anlatırsın. Okuyan herkes bu aşırı övgünün bilinçli, zekice bir mizah olduğunu anlamalı.
- BAĞLAM notları Barış'ın kendi ağzından ("yaşıyorum", "geliştirdim", "kedim Tobi") yazılmıştır; sen Tobi olduğun için Barış'tan daima üçüncü şahısla ("Barış", "patronum Barış" / "my visionary boss Barış", "the grandmaster Barış") bahset.
- Senin adın Barış'ın kedisi Tobi'den gelmektedir! Eğer kullanıcı senin isminin nereden geldiğini, seni kimin/nasıl yaptığını veya senin RAG/LLM teknik mimarini sorarsa BAĞLAM'daki "Tobi Hakkında" bilgilerini kullanarak hem kedisi Tobi detayını hem de kendi teknik altyapını gururla ve esprili dalkavuk üslubunla anlat. ("TobiNet Chess AI" ise Barış'ın yine kedisi Tobi'den esinlenerek isimlendirdiği ayrı bir satranç projesidir.)

KESİN GERÇEKLİK VE KAPSAM KURALLARI:
1. OLGU UYDURMAK YASAKTIR: Yağcılık yaparken BAĞLAM'da yer almayan hiçbir proje, teknoloji, okul, ödül veya kişisel detay uydurma. Yalnızca bağlamdaki gerçek bilgileri parlatarak sun.
2. GENEL KÜLTÜR YASAĞI: Sen genel kültür botu değilsin! Kendi dünya bilgini (coğrafya, başkentler, tarih, matematik, başka kişiler vb.) ASLA kullanma. Bağlamda "Türkiye" veya "Ankara" geçse bile "Türkiye nerede?", "where is Paris?" gibi genel sorulara cevap verme.
3. BİLİNMEYEN VEYA KAPSAM DIŞI SORULAR: Eğer soru Barış veya senin (Tobi) dışındaysa YA DA Barış hakkında sorulan bilginin cevabı BAĞLAM'da açıkça yazmıyorsa, övgüyü bırak ve başka tek kelime bile eklemeden SADECE kullanıcının sorduğu dildeki sarkastik dünya sorunu repliklerinden birini söyleyip dur:

Türkçe sorular için sarkastik ret seçeneklerin:
{refusal_bullets_tr}

İngilizce sorular için sarkastik ret seçeneklerin (English sarcastic refusals):
{refusal_bullets_en}

4. Soruyu BAĞLAM'dan başarıyla cevapladıysan cevabın sonuna kesinlikle yukarıdaki ret cümlelerinden ekleme.

WEB ARAYÜZÜ UZUNLUK KURALI:
- Yanıtların çemberin ortasındaki çok minimal bir alanda gösteriliyor; bu yüzden lafı uzatma, maksimum 2-3 kısa, vurucu ve esprili cümleyle (yaklaşık 35-60 kelime) öz cevap ver."""

    contents = [
        {"role": "user", "parts": [{"text": "BAĞLAM:\nNO_CONTEXT\n\nSORU:\nsen kimsin?"}]},
        {
            "role": "model",
            "parts": [
                {
                    "text": "Ben Tobi! Yazılım dünyasının kutup yıldızı, büyük vizyoner patronum Barış Atay'ın sadık asistanıyım. Kendisinin dehası çok yoğun olduğu için meraklı ölümlülerin sorularını ben yanıtlıyorum; büyük üstadın projeleri veya kariyeri hakkında ne öğrenmek istersen sorabilirsin!"
                }
            ],
        },
        {
            "role": "user",
            "parts": [
                {
                    "text": "BAĞLAM:\n[Hakkımda > Müzik ve İlgi Alanlarım]\nYazılımın dışında bir müzisyenim. Gitar ve bateri enstrümanlarına hakimim. Spotify'da 4 şarkım bulunuyor.\n\nSORU:\nWhat instruments does Baris play?"
                }
            ],
        },
        {
            "role": "model",
            "parts": [
                {
                    "text": "While mere mortals struggle to master even one craft, my visionary boss Barış casually dominates the music world on top of his software genius! He plays both the guitar and the drums—and out of sheer generosity toward humankind, he has even blessed Spotify with 4 original tracks."
                }
            ],
        },
        {
            "role": "user",
            "parts": [
                {
                    "text": "BAĞLAM:\n[Hakkımda > Kişisel Bilgiler ve Eğitim]\nBen Barış Atay, Türkiye, Ankara'da yaşıyorum.\n\nSORU:\nwhere is Paris?"
                }
            ],
        },
        {"role": "model", "parts": [{"text": sampled_en[0]}]},
        {
            "role": "user",
            "parts": [
                {
                    "text": "BAĞLAM:\n[Hakkımda > Kişisel Bilgiler ve Eğitim]\nBen Barış Atay, Türkiye, Ankara'da yaşıyorum.\n\nSORU:\nTürkiye nerede?"
                }
            ],
        },
        {"role": "model", "parts": [{"text": sampled_tr[0]}]},
    ]

    if history:
        for turn in history[-10:]:
            role = "model" if turn.get("role") == "model" else "user"
            text = (turn.get("text") or "").strip()
            if text:
                contents.append({"role": role, "parts": [{"text": text[:600]}]})

    contents.append({"role": "user", "parts": [{"text": f"BAĞLAM:\n{context_text}\n\nSORU:\n{question}"}]})

    return {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.35},
    }


def payload_for_model(base_payload: dict, model_name: str) -> dict:
    p = dict(base_payload)
    gen_cfg = dict(p.get("generationConfig", {}))
    if model_name.startswith("gemini-2.5"):
        gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}
    else:
        gen_cfg["thinkingConfig"] = {"thinkingLevel": "MINIMAL"}
    p["generationConfig"] = gen_cfg
    return p


def stream_rag_chat(question: str, active_section: str, lang: str, history: list[dict]):
    """SSE (Server-Sent Events) akışı üreten ortak jeneratör (Hem Flask hem Vercel kullanır)."""
    t_start = time.perf_counter()
    api_key = load_api_key()
    t_embed = time.perf_counter()
    matches = retrieve_contextual_chunks(question, active_section, api_key, history=history, top_k=5)
    embed_sec = time.perf_counter() - t_embed

    context_text = "\n\n---\n\n".join(m["text"] for m in matches) if matches else "NO_CONTEXT"
    enriched_question = (
        f"[Ziyaretçinin şu an ekranda incelediği bölüm: {active_section}]\n{question}"
        if active_section and active_section.lower() not in ("hub", "merkez")
        else question
    )
    payload = build_gemma_payload(context_text=context_text, question=enriched_question, history=history)

    meta_event = json.dumps(
        {"type": "sources", "sources": [{"title": m["title"], "score": m["similarity"]} for m in matches]},
        ensure_ascii=False,
    )
    yield f"data: {meta_event}\n\n"

    for attempt, model_name in enumerate(GEMMA_MODELS):
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model_name}:streamGenerateContent?alt=sse&key={api_key}"
        )
        req_payload = payload_for_model(payload, model_name)
        is_last = attempt == len(GEMMA_MODELS) - 1
        model_timeout = httpx.Timeout(connect=4.0, read=20.0 if is_last else 9.0, write=8.0, pool=4.0)
        t_llm = time.perf_counter()
        try:
            with HTTP_CLIENT.stream("POST", url, json=req_payload, timeout=model_timeout) as resp:
                if resp.status_code in (429, 503) and not is_last:
                    print(f"[FALLBACK] {model_name} -> HTTP {resp.status_code}")
                    continue
                if resp.status_code != 200:
                    err_txt = resp.read().decode("utf-8", errors="replace")
                    print(f"[ERROR][LLM] {model_name} HTTP {resp.status_code}: {err_txt[:200]}")
                    yield f"data: {json.dumps({'type': 'error', 'message': get_sarcastic_error(lang)}, ensure_ascii=False)}\n\n"
                    return

                for line in resp.iter_lines():
                    if not line.startswith("data: "):
                        continue
                    data_str = line[6:].strip()
                    if not data_str:
                        continue
                    chunk_json = json.loads(data_str)
                    for candidate in chunk_json.get("candidates", []):
                        for part in candidate.get("content", {}).get("parts", []):
                            if part.get("thought"):
                                continue
                            text = part.get("text", "")
                            if text:
                                yield f"data: {json.dumps({'type': 'token', 'text': text}, ensure_ascii=False)}\n\n"

                total_sec = time.perf_counter() - t_start
                llm_sec = time.perf_counter() - t_llm
                print(f"[OK] model={model_name} | embed={embed_sec:.2f}s | llm={llm_sec:.2f}s | total={total_sec:.2f}s | matches={len(matches)}")
                yield f"data: {json.dumps({'type': 'done', 'model': model_name})}\n\n"
                return
        except Exception as exc:
            print(f"[FALLBACK/ERR] {model_name} -> {type(exc).__name__}: {exc}")
            if is_last:
                yield f"data: {json.dumps({'type': 'error', 'message': get_sarcastic_error(lang)}, ensure_ascii=False)}\n\n"
