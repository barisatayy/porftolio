import json
import os
import random
import time
from pathlib import Path
import chromadb
import httpx

VECTOR_DB_DIR = "vector_db"
COLLECTION_NAME = "portfolio"
EMBED_MODEL = "models/gemini-embedding-001"

# Öncelikli olarak Gemma 4 31B -> 26B kullanır; gündüz yoğunluğunda (503) kesintisiz yanıt için gemini-2.5-flash yedeklidir
GEMMA_MODELS = ["gemma-4-31b-it", "gemma-4-26b-a4b-it", "gemini-2.5-flash"]
MIN_SIMILARITY = 0.58  # gemini-embedding-001 (3072 boyut) için kalibre edilmiş benzerlik barajı

# Türkçe sarkastik / dünya sorunları temalı cevap havuzu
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

# İngilizce sarkastik / dünya sorunları temalı cevap havuzu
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


# Ortak HTTP istemcisi (Connection Pooling: her soruda sıfırdan TLS el sıkışmasını önler)
HTTP_CLIENT = httpx.Client(
    limits=httpx.Limits(max_keepalive_connections=10, max_connections=20),
)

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
    pool = SARCASTIC_ERRORS_EN if lang == "en" else SARCASTIC_ERRORS_TR
    return random.choice(pool)


def load_api_key() -> str:
    """API anahtarını ortam değişkeninden veya .env dosyasından güvenli şekilde okur."""
    if os.environ.get("GOOGLE_API_KEY"):
        return os.environ["GOOGLE_API_KEY"].strip()

    env_path = Path(".env")
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("GOOGLE_API_KEY="):
                return line.split("=", 1)[1].strip()

    raise RuntimeError("GOOGLE_API_KEY bulunamadı! Lütfen .env dosyasını kontrol et.")


def embed_query_google(question: str, api_key: str) -> list[float]:
    """Kullanıcının sorusunu Google gemini-embedding-001 (RETRIEVAL_QUERY) ile vektöre çevirir."""
    url = f"https://generativelanguage.googleapis.com/v1beta/{EMBED_MODEL}:embedContent?key={api_key}"
    payload = {
        "model": EMBED_MODEL,
        "content": {"parts": [{"text": question}]},
        "taskType": "RETRIEVAL_QUERY",  # Arama sorusu olduğunu belirtiyoruz
    }

    resp = HTTP_CLIENT.post(
        url,
        json=payload,
        timeout=httpx.Timeout(connect=5.0, read=12.0, write=10.0, pool=5.0),
    )
    if resp.status_code != 200:
        raise RuntimeError(f"Query Embedding Hatası ({resp.status_code}): {resp.text}")
    return resp.json()["embedding"]["values"]


def build_gemma_payload(
    context_text: str,
    question: str,
    history: list[dict] | None = None,
) -> dict:
    """Gemma 4 (31B) için iki dilli (TR & EN) sistem talimatı, few-shot ve sohbet hafızası üretir."""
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

4. Soruyu BAĞLAM'dan başarıyla cevapladıysan cevabın sonuna kesinlikle yukarıdaki ret cümlelerinden ekleme."""

    contents = [
        {
            "role": "user",
            "parts": [{"text": "BAĞLAM:\nNO_CONTEXT\n\nSORU:\nsen kimsin?"}],
        },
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
        {
            "role": "model",
            "parts": [{"text": sampled_en[0]}],
        },
        {
            "role": "user",
            "parts": [
                {
                    "text": "BAĞLAM:\n[Hakkımda > Kişisel Bilgiler ve Eğitim]\nBen Barış Atay, Türkiye, Ankara'da yaşıyorum.\n\nSORU:\nTürkiye nerede?"
                }
            ],
        },
        {
            "role": "model",
            "parts": [{"text": sampled_tr[0]}],
        },
    ]

    # Tobi'nin önceki sohbet hafızasını (user/model turları) ekliyoruz
    if history:
        for turn in history[-10:]:
            role = "model" if turn.get("role") == "model" else "user"
            text = (turn.get("text") or "").strip()
            if text:
                contents.append({"role": role, "parts": [{"text": text[:600]}]})

    contents.append(
        {
            "role": "user",
            "parts": [{"text": f"BAĞLAM:\n{context_text}\n\nSORU:\n{question}"}],
        }
    )

    return {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.35,
            "thinkingConfig": {"thinkingLevel": "MINIMAL"},
        },
    }


def retrieve_similar_chunks(
    question: str,
    api_key: str,
    top_k: int = 5,
    min_similarity: float = MIN_SIMILARITY,
) -> list[dict]:
    """Soruyu Google gemini-embedding-001 ile vektöre çevirir ve ChromaDB'den en yakın parçaları getirir."""
    client = chromadb.PersistentClient(path=VECTOR_DB_DIR)
    collection = client.get_collection(name=COLLECTION_NAME)

    query_vector = embed_query_google(question, api_key)

    results = collection.query(
        query_embeddings=[query_vector],
        n_results=top_k,
    )

    retrieved = []
    for i in range(len(results["ids"][0])):
        distance = results["distances"][0][i]
        similarity = 1 - distance
        if similarity >= min_similarity:
            retrieved.append(
                {
                    "id": results["ids"][0][i],
                    "similarity": similarity,
                    "metadata": results["metadatas"][0][i],
                    "text": results["documents"][0][i],
                }
            )

    return retrieved


def payload_for_model(base_payload: dict, model_name: str) -> dict:
    """Modele uygun thinking kapatma ayarını seçer."""
    p = dict(base_payload)
    gen_cfg = dict(p.get("generationConfig", {}))
    if model_name.startswith("gemini-2.5"):
        gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}
    else:
        gen_cfg["thinkingConfig"] = {"thinkingLevel": "MINIMAL"}
    p["generationConfig"] = gen_cfg
    return p


def stream_gemma_response(payload: dict, api_key: str) -> None:
    """Google Gemma 4 (31B / 26B) üzerinden canlı akış (SSE streaming) ile yanıtı ekrana yazar."""
    for attempt, model_name in enumerate(GEMMA_MODELS):
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model_name}:streamGenerateContent?alt=sse&key={api_key}"
        )
        req_payload = payload_for_model(payload, model_name)
        with httpx.Client(timeout=60.0) as client:
            with client.stream("POST", url, json=req_payload) as resp:
                if resp.status_code in (429, 503) and attempt < len(GEMMA_MODELS) - 1:
                    continue
                if resp.status_code != 200:
                    error_body = resp.read().decode("utf-8", errors="replace")
                    raise RuntimeError(f"API Hatası ({resp.status_code}): {error_body}")

                print(f"\nTobi [{model_name}]: ", end="", flush=True)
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
                                print(text, end="", flush=True)
                print("\n")
                return


def ask_tobi(question: str, top_k: int = 5) -> None:
    """1) Google Embedding + ChromaDB ile parçaları bulur, 2) Gemma 4 31B ile Tobi yanıtı üretir."""
    api_key = load_api_key()
    matches = retrieve_similar_chunks(question, api_key=api_key, top_k=top_k)

    if matches:
        sources_summary = ", ".join(
            f"{m['metadata']['source']} ({m['similarity']:.2f})" for m in matches
        )
        print(f"\n[Çekilen Kaynaklar: {sources_summary}]")
        context_text = "\n\n---\n\n".join(m["text"] for m in matches)
    else:
        print(f"\n[Çekilen Kaynaklar: Barajı ({MIN_SIMILARITY}) geçen kayıt yok]")
        context_text = "NO_CONTEXT"

    payload = build_gemma_payload(context_text=context_text, question=question)
    stream_gemma_response(payload, api_key)


if __name__ == "__main__":
    print("=== Tobi (100% Google Embedding + Gemma 4 31B | Sıfır Ollama) Hazır! ===")

    print("Çıkmak için 'q' yazabilirsin.\n")
    while True:
        user_question = input("Sen: ").strip()
        if not user_question or user_question.lower() == "q":
            break

        ask_tobi(user_question, top_k=5)
