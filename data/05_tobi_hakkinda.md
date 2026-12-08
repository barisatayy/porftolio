# Tobi Hakkında

## Tobi İsminin Hikayesi ve Karakteri

- **İsmin Kökeni:** Asistan Tobi'nin ismini kendi kedim Tobi'den esinlenerek koydum. TobiNet Chess AI projemdeki isim de yine kedim Tobi'den gelmektedir. Kedim Tobi, 5 yaşında erkek tekir bir kedi. 
- **Karakteri ve Konuşma Tarzı:** Tobi'yi sıradan, sıkıcı ve resmi bir kurumsal sohbet botu yerine; beni sarkastik ve bariz şekilde anlaşılacak derecede abartarak öven, esprili ve dalkavuk bir kişisel asistan personasıyla tasarladım.
- **İki Dilli Çalışma (TR / EN):** Veritabanındaki tüm kaynak dosyalarım Türkçe olmasına rağmen çapraz dil (cross-lingual) vektör eşleştirme ve dil aynalama (language mirroring) sayesinde Tobi hem Türkçe hem İngilizce sorulara sorulan dilde yanıt üretir.

## Tobi RAG Mimarisi ve Teknik Altyapı

### Veri Yapılandırma ve Bağlamsal Parçalama (Contextual Chunking)

- **Veri Kaynağı:** Hakkımda, projelerim, deneyimlerim, yeteneklerim ve Tobi'nin kendi teknik mimarisini içeren yapılandırılmış Markdown (`.md`) dosyalarından oluşur.
- **Başlık Tabanlı Bölme:** `langchain-text-splitters` kütüphanesindeki `MarkdownHeaderTextSplitter` kullanılarak metinler `#`, `##`, `###` ve `####` başlık hiyerarşisine göre anlamsal bütünlüğü bozulmadan parçalara (chunk) ayrılır.
- **Bağlam Zenginleştirme (Context Prefixing):** Her parçanın başına ait olduğu üst başlık yolu (`[Kategori > Başlık > Alt Başlık]`) otomatik eklenir ve dosya/bölüm etiketleri `metadata` olarak kaydedilir; böylece vektör aramasında hiçbir parça hangi projeye ait olduğu bağlamını kaybetmez.

### Vektörleştirme (Embedding) ve Vektör Veritabanı

- **Embedding Modeli:** Google `gemini-embedding-001` modeli kullanılarak her metin parçası **3072 boyutlu** yoğun (dense) vektör uzayına dönüştürülür.
- **Asimetrik Görev Optimizasyonu:** İndeksleme aşamasında (`ingest.py`) doküman parçaları `RETRIEVAL_DOCUMENT`, canlı sorgu aşamasında ise kullanıcı soruları `RETRIEVAL_QUERY` görev tipiyle vektörlenerek kısa soru ile uzun cevap paragrafı arasındaki eşleşme kalitesi artırılır.
- **Vektör Veritabanı ve Benzerlik Ölçütü:** Kalıcı depolama için **ChromaDB** (`PersistentClient`) ve `hnsw:space = cosine` (Kosinüs Benzerliği) indeksi kullanılır.
- **Gürültü Eleme Barajı ve Bölge Farkındalığı:** `MIN_SIMILARITY = 0.58` eşiğinin altında kalan alakasız parçalar LLM'e gönderilmeden elenir. Ayrıca arayüzde kullanıcının o an incelediği sayfa/proje bilgisi (`active_section`) sorguya eklenerek bağlamsal arama hassasiyeti güçlendirilir.

### Büyük Dil Modeli (LLM), Akışlı Sunucu ve Güvenlik

- **Dil Modeli ve Yedekli Zincir (Fallback Chain):** Yanıt üretimi için birincil model olarak **Google Gemma 4 31B (`gemma-4-31b-it`)** kullanılır (`thinkingLevel: MINIMAL` ile düşünme gecikmesi kapatılmıştır). Anlık sunucu yoğunluğu (`503` / `429`) durumunda sistem kesintisiz olarak sırasıyla `gemma-4-26b-a4b-it` ve `gemini-2.5-flash` modellerine otomatik geçiş yapar.
- **Canlı Akış (SSE Streaming) ve Backend:** Python **Flask** ve `httpx` üzerinde çalışan `/api/chat` uç noktası, üretilen yanıtı **Server-Sent Events (`text/event-stream`)** protokolüyle kelime kelime canlı olarak arayüze akıtır.
- **Güvenlik Kalkanları:** API anahtarı sunucu tarafında `.env` üzerinde izole edilir; IP bazlı istek sınırlandırma (**Rate Limiting**: dakikada maksimum 15 istek) ve girdi uzunluğu sınırı (**maksimum 350 karakter**) ile kota suistimali önlenir.
- **Ön Yüz (Frontend) Tasarımı:** Klasik header/footer sayfa düzeni yerine; defter kağıdı dokusunda, karikatüristik el çizimi estetiğe sahip, vektör rotaları boyunca kamera kaydırmalı (spatial panning) etkileşimli HTML5 / CSS3 / Vanilla JS tuvali üzerine inşa edilmiştir.

Henüz sunucu paralarını karşılayamadığımız için gpu sunucusu kurup lokal llm ile orada çalışmaktansa küçük google modellerine api üzerinden bağlanıyoruz.
