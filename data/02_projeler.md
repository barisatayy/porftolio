# Projelerim

## Teknokent Avı

- **Proje Adı:** Teknokent Avı
- **Proje Bağlantısı:** https://github.com/barisatayy/teknokent_avi
- **Proje Tanımı:** Türkiye genelindeki teknokent ve teknoparklarda faaliyet gösteren teknoloji ve Ar-Ge firmalarını tek çatı altında toplayan, tarayıcı üzerinde istemci taraflı çalışan bir arama ve keşif platformu olarak geliştirdim.

### Veri Kapsamı ve İstatistikler

- **Kapsanan Bölge Sayısı:** 78 teknokent ve teknoloji geliştirme bölgesi
- **Kapsanan Şehir Sayısı:** 48 şehir
- **Toplam Firma Sayısı:** 5.718 doğrulanmış ve aktif teknoloji firması
- **Sınıflandırma Derinliği:** 12 ana sektör ve 188 dikey uzmanlık alanı

### Sistem Mimarisi ve Çalışma Aşamaları

- **Veri Toplama (Web Scraping):** Teknokentlerin firma dizinlerini tarayarak firmaların web sitelerine ulaştım ve site içeriklerinden kurumsal faaliyet özetlerini çıkardım.
- **LLM Tabanlı Taksonomi ve Sınıflandırma:** Çıkardığım kurumsal faaliyet özetlerini büyük dil modeli aracılığıyla analiz ettim; firmaları faaliyet alanlarına göre 12 standart ana sektör ve ilgili alt uzmanlık kategorilerine etiketledim.
- **Sunucusuz İstemci Mimarisi (Serverless Client-Side Architecture):** Sistemi, arka uç (backend) sunucusu veya API maliyeti olmadan çalışacak şekilde tasarladım. Veri setini optimize edilmiş JSON formatında istemci tarafına yükledim ve tüm arama ile filtreleme işlemlerinin doğrudan kullanıcının tarayıcı belleğinde gerçekleşmesini sağladım.

### Kullandığım Teknolojiler ve Altyapı

- **Büyük Dil Modeli (LLM):** Qwen3-32B-AWQ
- **Hesaplama Ortamı:** Google Colab (GPU)
- **Veri Kazıma ve Bot Koruması Aşma (WAF Bypass) Araçları:** Crawl4AI, Playwright, curl_cffi, BeautifulSoup4
- **Veri Formatı:** Optimize edilmiş JSON

---

## Lokal Şarkı ve Enstrüman Ayrıştırma Stüdyosu (Şarkı Ayırıcı)

- **Proje Adı:** Lokal Şarkı ve Enstrüman Ayrıştırma Stüdyosu (Şarkı Ayırıcı)
- **Proje Bağlantısı:** https://github.com/barisatayy/sarki_ayirici
- **Proje Tanımı:** Tamamen yerel, açık kaynaklı ve NVIDIA CUDA donanım hızlandırmalı olarak geliştirdiğim bir müzik ayrıştırma aracıdır. Herhangi bir ücretli API veya kota kısıtı olmadan şarkıları kullanıcının kendi ekran kartında sınırsız olarak ses kanallarına ayırmasını sağlar.

### Temel Özellikler ve Mimari

- **Çalışma Prensibi:** Aracı %100 yerel ve çevrimdışı çalışacak şekilde tasarladım; hiçbir harici API veya bulut servisine bağlanmaz.
- **Performans ve Donanım Hızlandırma:** Eklediğim NVIDIA GPU (CUDA) desteği ile 3-4 dakikalık bir şarkıyı ortalama 20-30 saniyede ayrıştırır.
- **Çıktı Kalitesi:** Yüksek çözünürlüklü 320kbps MP3 formatında ses çıktısı üretecek şekilde yapılandırdım.

### Sunduğum Giriş Seçenekleri

- **Yerel Dosya Yükleme:** MP3, WAV, FLAC, M4A, OGG ve AAC formatlarındaki dosyaları sürükle-bırak veya dosya seçici ile yükleme imkanı sundum.
- **YouTube Entegrasyonu:** YouTube video bağlantısını doğrudan arayüze yapıştırarak anlık ilerleme takibiyle MP3 olarak indirme ve ayrıştırma özelliği ekledim.
- **Otomatik Yapay Zeka Model Seçimi:** Kullanıcının seçtiği ayrıştırma hedefine göre Meta AI Demucs v4 mimarisine ait en uygun modeli (`htdemucs_ft` veya `htdemucs_6s`) otomatik seçecek bir yapı kurdum.

### Desteklediğim Ayrıştırma Modları ve Kanal Yapıları

- **Vokal & Altyapı (2 Kanal):** Vokal (Acapella) ve temiz altyapı.
- **Sadece Davul / Bateri Çıkar (2 Kanal):** Davul ritimleri ve davulsuz altyapı.
- **Sadece Bas Çıkar (2 Kanal):** Bas hattı ve bassız şarkı.
- **Sadece Piyano Çıkar (2 Kanal):** Piyano/klavye ve piyanosuz altyapı.
- **Sadece Gitar Çıkar (2 Kanal):** Gitar partileri ve gitarsız altyapı.
- **Tüm Temel Enstrümanlar & Vokal (4 Kanal):** Vokal, Davul, Bas, Diğer.
- **Gitar & Piyano Detaylı (6 Kanal):** Vokal, Davul, Bas, Gitar, Piyano, Diğer.

### Kullanıcı Deneyimi ve Dosya Yönetimi

- **Akıllı Bellek Yönetimi:** Ayrıştırılan dosyaların geçici bellekte tutulmasını ve yeni şarkı yüklendiğinde önceki verilerin otomatik temizlenerek disk alanının korunmasını sağladım.
- **Masaüstüne Kayıt:** Ayrıştırılan kanalları tek tıkla masaüstünde klasör oluşturarak kaydedecek ve ilgili klasörü otomatik açacak şekilde geliştirdim.
- **Dahili Müzik Çalar ve İndirme:** Ayrıştırılan tüm kanalların doğrudan tarayıcı arayüzünden dinlenebilmesini, tek tek veya toplu ZIP paketi halinde indirilebilmesini sağladım.

### Teknik Gereksinimler ve Kurulum

- **Sistem Gereksinimleri:** Python 3.10+, CUDA destekli NVIDIA Ekran Kartı, FFmpeg.
- **Kullandığım Teknolojiler ve Modeller:** Meta AI Demucs v4 (`htdemucs_ft`, `htdemucs_6s`), NVIDIA CUDA, FFmpeg, Python.
- **Kurulum Komutu:** `pip install -r requirements.txt`
- **Başlatma:** Windows ortamında `baslat.bat` dosyası çalıştırılarak yerel web arayüzünü (`http://localhost:7860`) başlatacak şekilde hazırladım.

---

## TobiNet Chess AI (TobiNet Chessbot)

- **Proje Adı:** TobiNet Chess AI (TobiNet Chessbot)
- **Proje Bağlantısı:** https://github.com/barisatayy/tobinet_chessbot
- **Proje Tanımı:** PyTorch derin öğrenme mimarisi üzerine inşa ettiğim özel satranç motorlarına ve modern, mobil uyumlu (responsive) bir web arayüzüne sahip yapay zeka tabanlı satranç platformudur.

### Yapay Zeka Motorları ve Mimari

- **Altyapı:** PyTorch derin öğrenme kütüphanesini kullandım.
- **Tobi Light:** Hızlı pozisyon değerlendirmesi ve sezgisel (heuristic) hamle seçimi yapan hafif model olarak geliştirdim.
- **Tobi Mid:** Derin arama algoritmaları ve gelişmiş pozisyon analizi ile güçlendirdiğim ResNet mimarisine sahip modeldir.
- **Model Yönetimi:** Model ağırlık dosyalarını Git LFS (Large File Storage) ile yönettim.

### Arayüz ve Kullanıcı Özellikleri

- **Web Arayüzü:** Masaüstü ve mobil cihazlar için optimize edilmiş duyarlı (responsive) bir tasarım geliştirdim.
- **Hamle İnceleme ve Analiz:** Maç sırasında veya maç tamamlandıktan sonra klavye yön tuşları ya da arayüz navigasyon butonları aracılığıyla hamleleri ileri-geri sarma ve anlık pozisyon analizi yapabilme özelliği ekledim.
- **Oyun ve Süre Modları:** 1 dakika, 3 dakika, 5 dakika, 10 dakika, 15 dakika ve sınırsız süre seçenekleri sundum.

### Teknik Gereksinimler, Kurulum ve Çalıştırma

- **Depo Klonlama:** `git clone https://github.com/barisatayy/tobinet_chessbot.git`
- **Model Ağırlıklarını Çekme:** `git lfs pull`
- **Bağımlılık Kurulumu:** `pip install -r requirements.txt`
- **Sunucuyu Başlatma:** `python server.py` komutu veya Windows ortamında doğrudan `TobiNet_Baslat.bat` dosyası çalıştırılarak başlatılacak şekilde yapılandırdım.
- **Erişim Adresi:** https://github.com/barisatayy/tobinet_chessbot

---

## Finansal Zaman Serisi Tahmini ve Hiperparametre Optimizasyonu (Finans Tahmin) - Lisans Bitirme Projem

- **Proje Adı:** Finansal Zaman Serisi Tahmini ve Hiperparametre Optimizasyonu (Finans Tahmin), (Lisans Bitirme Projem)
- **Proje Bağlantısı:** https://github.com/barisatayy/finans_tahmin
- **Proje Tanımı:** Lisans bitirme projem kapsamında geliştirdiğim; finansal varlıkların (döviz, altın, kripto para ve hisse senetleri) zaman serisi verileri üzerinde model eğitimi, ileriye dönük tahminleme ve hiperparametre optimizasyonu (grid search) gerçekleştiren iki modüllü yapay zeka ve veri analizi sistemidir.
- **Lisans ve Kullanım Kapsamı:** Akademik ve araştırma amaçlı kullanıma açık olarak sundum.

### Sistem Mimarisi ve Modüller

#### Tahmin Uygulaması (`app.py`)

- **Teknoloji:** Streamlit web arayüzü ve Yahoo Finance API entegrasyonu kullandım.
- **İşleyiş:** Canlı piyasa verilerini çeken, seçilen varlık ve tahmin ufkuna (1 - 12 ay) göre modeli eğiten, geçmiş veriler üzerindeki test performansını ölçen ve gelecek dönem projeksiyonunu (%95 güven aralığı ile) hesaplayan bir akış kurdum.
- **Veri Ön İşleme ve Donanım Ayarları:** Model hiperparametreleri, eksik veri doldurma yöntemleri, logaritma dönüşümü ve CUDA GPU seçiminin yapılabilmesini sağladım.
- **Dışa Aktarım:** Tahmin sonuçlarının ve belirsizlik/güven aralıklarının Excel (`.xlsx`) formatında dışa aktarılabilmesini ekledim.

#### Grid Search Paneli (`grid_search/server.py`)

- **Teknoloji:** Flask ve Socket.IO (WebSocket) tabanlı web arayüzü geliştirdim.
- **İşleyiş:** 10 farklı model için eşzamanlı hiperparametre kombinasyonlarını test eden ve her varlık için 3, 6 ve 12 aylık vadelerde en düşük hata ile en yüksek R² değerini veren parametre setlerini belirleyen bir sistem kurdum.
- **İzleme ve Performans:** Eğitim süreçlerinin, epoch kayıplarının, tamamlanma yüzdelerinin ve anlık stdout çıktılarının WebSocket üzerinden canlı izlenebilmesini sağladım. Her bir veri setini, GPU donanım gücüne bağlı olarak ortalama 1 saat içerisinde 3 ayrı vade için optimize edecek şekilde tasarladım.

#### Otomatik Çıktı ve Checkpoint Dosyaları

- **`grid_search_en_iyi_modeller.csv`:** Her varlığın 3, 6 ve 12 aylık vadelerdeki en başarılı modellerini, optimal hiperparametrelerini ve metrik skorlarını içerecek; her iyileşmede veya işlem durdurulduğunda anlık güncellenecek şekilde yapılandırdım.
- **`grid_search_tum_denemeler.csv`:** Yapılan binlerce denemenin tüm parametre kombinasyonlarını, sürelerini ve test metriklerini içeren kesintisiz checkpoint kayıt dosyası olarak tasarladım.

### Desteklediğim Modeller ve Kategorileri

- **İstatistiksel / Volatilite Modelleri:** GARCH, EGARCH (Volatilite kümelenmesi ve asimetrik şok modellemesi).
- **Makine Öğrenmesi:** XGBoost (Gecikme / lag öznitelikleriyle eğitilen gradyan artırma ağaçları).
- **Aditif Zaman Serisi:** Prophet (Trend kırılımları ve dönemsellik ayrıştırması).
- **Derin Öğrenme (Yapay Sinir Ağları):** LSTM, NBEATS, NHITS (Çok katmanlı ve blok tabanlı mimariler).
- **Transformer Modelleri:** PatchTST, TFT, TiDE (Uzun vadeli bağımlılıkları modelleyen zaman serisi transformatörleri).

### Değerlendirme Metrikleri

- **R² (Belirleme Katsayısı):** Açıklanan varyans oranı.
- **MAE (Mean Absolute Error):** Ortalama mutlak hata.
- **RMSE (Root Mean Squared Error):** Hata karelerinin ortalamasının karekökü.
- **MAPE (Mean Absolute Percentage Error):** Yüzdesel mutlak hata.
- **Yön Doğruluğu (%):** Fiyat hareket yönünün doğru tahmin edilme oranı.

### Dizin Yapısı

- `app.py`: Streamlit tahmin arayüzü.
- `ml_models.py`: Model tanımları ve eğitim fonksiyonları.
- `data_fetching.py`: Veri indirme ve ön işleme boru hattı.
- `requirements.txt`: Python bağımlılık listesi.
- `assets/`: Dokümantasyon görselleri.
- `grid_search/server.py`: Flask ve Socket.IO sunucusu.
- `grid_search/worker.py`: Model çalıştırma ve metrik hesaplama motoru.
- `grid_search/grids.py`: Hiperparametre arama uzayları.
- `grid_search/templates/` ve `grid_search/static/`: Dashboard arayüz şablonu, stil ve betik dosyaları.

### Teknik Gereksinimler, Kurulum ve Çalıştırma

- **Python Sürümü ve Ortam:** Python 3.12 (Conda ortamı önerilir: `conda create -n tsf python=3.12 -y`), CUDA destekli PyTorch.
- **Depo Klonlama:** `git clone https://github.com/barisatayy/finans_tahmin.git`
- **Bağımlılık Kurulumu:** `pip install -r requirements.txt`
- **Tahmin Uygulamasını Başlatma:** `streamlit run app.py` (Erişim: `http://localhost:8501`)
- **Grid Search Panelini Başlatma:** `python grid_search/server.py` (Erişim: `http://localhost:5050`)
