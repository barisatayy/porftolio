import json
import os
from pathlib import Path
import chromadb
import httpx
from langchain_text_splitters import MarkdownHeaderTextSplitter

DATA_DIR = Path("data")
VECTOR_DB_DIR = "vector_db"
VECTORS_JSON_PATH = Path("vectors.json")
COLLECTION_NAME = "portfolio"
EMBED_MODEL = "models/gemini-embedding-001"

# Markdown başlık seviyelerini metadata alanlarına eşliyoruz
HEADERS_TO_SPLIT_ON = [
    ("#", "kategori"),
    ("##", "baslik"),
    ("###", "alt_baslik"),
    ("####", "detay"),
]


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


def load_and_chunk_markdown(data_dir: Path) -> list[dict]:
    """data/ klasöründeki .md dosyalarını başlık hiyerarşisine göre parçalar."""
    splitter = MarkdownHeaderTextSplitter(
        headers_to_split_on=HEADERS_TO_SPLIT_ON,
        strip_headers=True,
    )

    chunks = []
    for md_path in sorted(data_dir.glob("*.md")):
        raw_text = md_path.read_text(encoding="utf-8")
        docs = splitter.split_text(raw_text)

        for doc in docs:
            metadata = {
                "source": md_path.name,
                **doc.metadata,
            }

            # Markdown yatay ayraç satırlarını (---) temizliyoruz
            clean_content = "\n".join(
                line for line in doc.page_content.splitlines() if line.strip() != "---"
            ).strip()

            # Üst başlık yolunu metnin başına ekleyerek chunk'a bağlam kazandırıyoruz
            header_parts = [
                metadata[key]
                for key in ("kategori", "baslik", "alt_baslik", "detay")
                if key in metadata
            ]
            context_prefix = " > ".join(header_parts)
            enriched_text = f"[{context_prefix}]\n{clean_content}" if context_prefix else clean_content

            chunks.append(
                {
                    "text": enriched_text,
                    "metadata": metadata,
                }
            )

    return chunks


def embed_documents_google(texts: list[str], api_key: str) -> list[list[float]]:
    """Tüm chunk'ları tek seferde (batch) Google gemini-embedding-001 ile vektöre çevirir."""
    url = f"https://generativelanguage.googleapis.com/v1beta/{EMBED_MODEL}:batchEmbedContents?key={api_key}"
    payload = {
        "requests": [
            {
                "model": EMBED_MODEL,
                "content": {"parts": [{"text": text}]},
                "taskType": "RETRIEVAL_DOCUMENT",  # Doküman/cevap parçası olduğunu belirtiyoruz
            }
            for text in texts
        ]
    }

    with httpx.Client(timeout=30.0) as client:
        resp = client.post(url, json=payload)
        if resp.status_code != 200:
            raise RuntimeError(f"Embedding API Hatası ({resp.status_code}): {resp.text}")
        data = resp.json()

    return [item["values"] for item in data["embeddings"]]


def build_vector_db(chunks: list[dict]) -> None:
    """Chunk'ları Google Embedding API ile vektöre çevirir ve ChromaDB'ye (vector_db/) kaydeder."""
    api_key = load_api_key()
    texts = [chunk["text"] for chunk in chunks]
    metadatas = [chunk["metadata"] for chunk in chunks]
    ids = [f"chunk_{i}" for i in range(1, len(chunks) + 1)]

    print(f"Google '{EMBED_MODEL}' modeli ile {len(texts)} chunk vektöre çevriliyor...")
    embeddings = embed_documents_google(texts, api_key)
    print(f"Embedding tamamlandı! (Yeni vektör boyutu: {len(embeddings[0])})")

    client = chromadb.PersistentClient(path=VECTOR_DB_DIR)

    # Eski (1024 boyutlu bge-m3) koleksiyonu silip 3072 boyutlu yeni koleksiyonu kuruyoruz
    try:
        client.delete_collection(COLLECTION_NAME)
    except Exception:
        pass

    collection = client.create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )

    collection.add(
        ids=ids,
        embeddings=embeddings,
        documents=texts,
        metadatas=metadatas,
    )
    print(f"Başarılı! {collection.count()} kayıt '{VECTOR_DB_DIR}/' içine kaydedildi.")

    # Vercel / hafif sunucu dağıtımı için saf JSON vektör indeksini de dışa aktarıyoruz
    records = [
        {
            "id": chunk_id,
            "text": text,
            "metadata": meta,
            "embedding": emb,
        }
        for chunk_id, text, meta, emb in zip(ids, texts, metadatas, embeddings)
    ]
    VECTORS_JSON_PATH.write_text(
        json.dumps({"model": EMBED_MODEL, "records": records}, ensure_ascii=False),
        encoding="utf-8",
    )
    size_kb = VECTORS_JSON_PATH.stat().st_size / 1024
    print(f"Vercel indeksi hazır: '{VECTORS_JSON_PATH}' ({len(records)} kayıt, {size_kb:.1f} KB)")


if __name__ == "__main__":
    all_chunks = load_and_chunk_markdown(DATA_DIR)
    build_vector_db(all_chunks)
