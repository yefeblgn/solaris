import { getLanguage } from '../i18n';

const NEWS_DATA = {
  tr: [
    {
      id: 'v0.2.6',
      version: 'v0.2.6',
      date: '2026-06-09',
      title: 'Animasyonlu Pet Kozmetikleri Geldi!',
      body: `Solaris kozmetik dünyasına bambaşka bir tür ekledik: artık karakterinin yanında süzülen, canlı animasyonlu ve sesli PET\'lere sahip olabilirsin. Pelerin, kanat ve şapkadan sonra şimdi de küçük yoldaşlar Mağaza\'da!

─────────────────────────────────
🐾  YENİ: ANİMASYONLU PET\'LER
─────────────────────────────────

• 8 Yeni Pet — Bebek Ghast, Bombacı Creeper, Top, Kapüşonlu Tilki, Lama, Sapan, Şık Pillager ve Pırıltılı Cadı. Her biri elle hazırlanmış 3B modeller.

• Gerçek Animasyon — Pet\'ler statik durmuyor; kendi idle (boşta durma) animasyonlarını sürekli döngüde oynatır. Sallanır, kıpırdar, yaşar. Blockbench keyframe animasyonları artık hem launcher önizlemesinde hem oyun içinde birebir aynı oynatılıyor.

• Karaktere Eşlik — Pet\'in karakterinin sol üstünde süzülerek seni takip eder; yumuşak bir iniş-çıkış efektiyle havada durur.

• Özel Sesler — Her pet\'in kendine ait özel sesi var. Pet\'i taktığın an çalar, ardından ara sıra ortam sesi olarak tekrar eder. Oyun içinde sesler mesafeyle kısılır — yani yalnızca yakınındaki oyuncuların pet\'lerini duyarsın.

─────────────────────────────────
🛍️  NASIL EDİNİLİR?
─────────────────────────────────

• Mağaza — Kozmetikler → Pet sekmesinden tüm pet\'leri 3B olarak önizleyebilir, üzerine gelince döndürebilirsin. Suncoin ile satın al.

• Gardrop — Sahip olduğun pet\'leri Gardrop\'tan tek tıkla tak/çıkar; değişiklik anında 3B önizlemeye ve oyuna yansır.

─────────────────────────────────
✨  KOZMETİK ÖNİZLEMESİ KÖKTEN YENİLENDİ
─────────────────────────────────

Bu sürümde pelerin/kanat/şapka önizlemesini de oyun içi motorla birebir aynı olacak şekilde yeniden yazdık:

• HD & Animasyonlu Pelerinler — HD ve frame\'li (animasyonlu) pelerinler artık doğru ve ters dönmeden gösteriliyor.

• Kanatlar — Sırta doğru hizada oturuyor, gövdenin içine girmiyor; doğal bir kanat çırpma hareketiyle açılıp kapanıyor.

• Şapkalar — Kafayı doğru saran, hatasız 3B modeller olarak render ediliyor.

─────────────────────────────────

Yeni pet\'ini seç, karakterini canlandır! Beğendiğin bir pet\'i kaçırdığını mı düşünüyorsun ya da bir hata mı fark ettin? Discord sunucumuza her zaman bekleriz.`,
      tag: 'güncelleme',
      image: './petupdate.png',
    },
    {
      id: 'v0.0.4',
      version: 'v0.0.4',
      date: '2026-05-19',
      title: 'Sesli Arama, Ses Ayarları & Büyük Kararlılık Güncellemesi',
      body: `Beta sürecinde topluluğumuzdan gelen geri bildirimleri ve kendi testlerimizi değerlendirdik. Bu güncellemeyle Solaris Launcher\'a tamamen yeni bir sesli iletişim katmanı eklendi, mevcut sosyal altyapı kökten iyileştirildi ve onlarca ince hata giderildi.

─────────────────────────────────
🎙️  YENİ: P2P SESLİ ARAMA
─────────────────────────────────

• Anlık Sesli Arama — Arkadaş profiline gir, "Ara" butonuna bas; WebRTC üzerinden doğrudan eşten-eşe şifrelenmiş sesli bağlantı kurulur. Discord benzeri bir deneyim, tamamen launcher içinde.

• Farklı Ağlardan Bağlantı — STUN + TURN röle desteği sayesinde her iki taraf da farklı ev ağlarında veya mobil bağlantıda olsa bile aramalar sorunsuz çalışır. Simetrik NAT engeli artık aşılmış durumda.

• Mikrofon Susturma — Aramadayken tek tıkla sesi kes/aç. Sessize alma ve açma anında ses efektiyle birlikte gerçekleşir.

• Konuşma Tespiti — Kim konuşuyor anlık olarak gösterilir; konuşan tarafın avatarı yanıp söner.

• Gelen Arama Bildirimi — Arkadaşın seni aradığında köşede zil sesiyle arama modalı belirir; reddet veya kabul et.

─────────────────────────────────
🔊  YENİ: SES AYARLARI
─────────────────────────────────

• Giriş / Çıkış Cihazı — Bilgisayarındaki tüm mikrofonlar ve hoparlörler listelenir; aramada kullanmak istediğini kolayca seçebilirsin.

• Gürültü Engelleyici, Eko Azaltma, Otomatik Kazanç — Her birini bağımsız olarak açıp kapatabilirsin.

• Ses Seviyesi Kontrolü — Mikrofon ve hoparlör ses düzeyleri kaydırıcıyla ayarlanabilir; değişiklikler süregelen aramaya anında yansır.

• Canlı Cihaz Değişimi — Arama devam ederken farklı bir mikrofona geçebilirsin; bağlantı kesilmez.

─────────────────────────────────
💬  SOSYAL & MESAJLAŞMA İYİLEŞTİRMELERİ
─────────────────────────────────

• Anlık Mesaj Teslimi — Sohbet kutusunu kapatıp açmana gerek yok; gelen mesajlar artık gerçek zamanlı olarak ekrana düşer. Zustand selector kapatma hatası giderildi.

• Bildirim Sesi — Yeni mesaj veya arkadaşlık isteği geldiğinde doğru ses dosyası çalınacak şekilde düzeltildi.

• Çevrimiçi Durum Güvenilirliği — Arkadaşın launcher\'a girdiğinde sende "çevrimdışı" görünmeye devam eden sorun çözüldü. Her 60 saniyede bir durum yenileme ile maksimum 1 dakikalık gecikmeye indirildi.

• Anlık Presence Güncellemeleri — WebSocket üzerinden gelen presence event\'leri artık çoklu sunucu ortamında da tüm bağlı istemcilere ulaşıyor.

─────────────────────────────────
🐛  DÜZELTİLEN HATALAR
─────────────────────────────────

• Sesli arama bitişi veya başlangıcında kullanıcı adının "?" ve avatarın Steve görünmesi düzeltildi — çıkış animasyonu süresince peer bilgisi artık dondurulmuş olarak gösteriliyor.

• Farklı ağlarda yapılan sesli aramalarda sesin karşıya iletilmemesi sorunu düzeltildi — callee aramanın cevabından önce gelen ICE adayları artık kaybedilmiyor.

• Ses cihazı seçim panelinin ekran dışına taşması düzeltildi; panel artık yerinde açılan iki sütunlu bir akordiyon olarak çalışıyor.

─────────────────────────────────

Bildirmek istediğin bir hata ya da önerin mi var? Discord sunucumuza her zaman bekleriz.`,
      tag: 'güncelleme',
      image: './voiceupdate.png',
    },
    {
      id: 'v0.0.1',
      version: 'v0.0.1',
      date: '2026-05-13',
      title: 'Solaris Launcher Açık Beta’da!',
      body: `Solaris Launcher artık açık betada! Topluluğumuza özel olarak geliştirilen bu launcher\'ı indirip kullanmaya başlayabilirsin. İşte seni bekleyen her şey:

─────────────────────────────────
🚀  OYUN BAŞLATMA & PROFİL SİSTEMİ
─────────────────────────────────

• Çoklu Profil Desteği — Profil sistemi. Her profil kendi Minecraft sürümünü, loader\'ını (Vanilla / Fabric / Forge) ve mod/texture pack/shader setini bağımsız olarak taşır.

• Sürüm Yükleyici — Mojang manifest\'inden tüm Minecraft sürümleri canlı listelenir. Vanilla, Fabric ve Forge\'u tek tıkla kurabilir, sürüm ve loader versiyonunu serbestçe seçebilirsin.

• Otomatik Ortam Kurulumu — Her launch öncesinde seçili profilin MC + loader kurulumu eksikse otomatik indirilir ve yapılandırılır; ayrı bir adım gerekmez.

• Durdur Butonu — Oyun başlatılırken veya çalışırken Durdur butonuyla süreci istediğin an kesebilirsin.

• Sunucuya Otomatik Bağlan — Bir sunucu kartından "Oyna" dediğinde Minecraft açılır ve doğrudan o sunucuya bağlanır; Ana Menü\'ye düşmez.

─────────────────────────────────
🧩  MOD & İÇERİK YÖNETİMİ
─────────────────────────────────

• Modrinth Tarayıcı — Binlerce mod, texture pack ve shader\'ı launcher içinden arayabilir, filtreleyebilir ve tek tıkla kurabilirsin. Her içerik aktif profil sürümüne göre uyumlu versiyonu otomatik seçer.

• Favoriler — Beğendiğin modları kalp butonuyla işaretle; "Favorilerim" sekmesinden hızla eriş.

• Profil Başına Bağımsız Klasörler — Modlar, texture pack\'ler ve shader\'lar her profil için ayrı dizinlerde saklanır; profil değiştirince launcher içerikler otomatik güncellenir.

• SHA-512 Doğrulaması — İndirilen her mod bütünlük doğrulamasından geçer; bozuk veya değiştirilmiş dosya kurulmaz.

─────────────────────────────────
🌐  TOPLULUK SUNUCULARI (KEŞFET)
─────────────────────────────────

• Keşfet Sayfası — Topluluğun paylaştığı aktif sunucuları gerçek zamanlı listeler; 10 dakika içinde kalp atışı gönderen sunucular "Aktif" olarak işaretlenir.

• Otomatik Yenileme — Keşfet sayfası her 30 saniyede bir arka planda yenilenir; yeni açılan sunucular sayfayı yenilemene gerek kalmadan belirir.

• Modlu Sunucuya Katıl — Zorunlu mod listesi olan bir sunucuya katılmak istediğinde "Modlu Sunucuya Katıl" modalı açılır. Mods listesini onaylayınca gerekli modlar otomatik indirilir ve oyun başlatılır.

• frpc Tünel Sistemi — Kendi yerel Minecraft sunucunu kamuya açmak için frpc tüneli tek tıkla oluşturulur. Cloudflare SRV kaydı otomatik oluşturulur; bağlantı adresi anında paylaşılabilir.

• Yerel Sunucu Yöneticisi — Vanilla, Paper, Fabric, Forge ve daha fazlası için launcher içinden sunucu kur, başlat, durdur; konsol çıktısını canlı izle.

─────────────────────────────────
👥  SOSYAL & ARKADAŞ SİSTEMİ
─────────────────────────────────

• Arkadaşlık Sistemi — Arkadaş ekle, istekleri kabul et ya da reddet; arkadaşlarının çevrimiçi / oyunda / boşta durumunu anlık takip et.

• Direkt Mesajlaşma — Launcher içinden arkadaşlarınla özel mesaj gönder; yazıyor bildirimi ve okunmamış sayacı desteklenir.

• Gerçek Zamanlı Presence — Çevrimiçi, Oyunda, Boşta, Rahatsız Etme ve Görünmez modları arasında geçiş yap. Arkadaşların hangi sunucuda oynadığını görebilir, sağ kenar çubuğundan canlı takip edebilirsin.

• Discord Rich Presence — Launcher açıkken Discord\'un "Şu an oynuyor" bölümünde Solaris Launcher aktiviten görünür. Oyundayken "Oyuna Katıl" butonu ile arkadaşların doğrudan sunucuna katılabilir.

─────────────────────────────────
⚙️  AYARLAR & KİŞİSELLEŞTİRME
─────────────────────────────────

• RAM & Çözünürlük — Oyuna ayrılan min/max RAM değerlerini kaydırıcıyla belirle; pencere çözünürlüğünü ve tam ekran modunu ayarla.

• Kapat → Sistem Tepsisi — Pencereyi kapattığında launcher arka planda çalışmaya devam eder. Tepsi ikonundan sekmelere hızla ulaşabilirsin.

• Launcher İçe Aktarma — Lunar Client, Badlion, Feather veya TLauncher kullanıyorsan ayarlarını, modlarını ve texture pack\'lerini Solaris\'e aktarabilirsin.

• Bildirimler — Arkadaşlık istekleri, gelen mesajlar ve launcher güncellemeleri için masaüstü bildirimleri; hangi bildirim türlerinin gelmesini istediğini ayarlayabilirsin.

• Gizlilik — Presence görünürlüğünü "Herkes", "Sadece Arkadaşlar" veya "Kimse" olarak ayarla.

─────────────────────────────────
🔄  OTOMATİK GÜNCELLEME
─────────────────────────────────

• Yeni sürüm çıktığında launcher içinde güncelleme bildirimi belirir. "[mandatory]" olarak işaretlenen güncellemeler zorunlu tutulur ve atlanamaz. İndirme tamamlanınca launcher kapanırken otomatik kurulur.

─────────────────────────────────

Solaris Launcher tamamen ücretsiz ve topluluğumuza özel olarak geliştirilmektedir. Hata bildirimleri ve öneriler için Discord sunucumuza katılmayı unutma!`,
      tag: 'duyuru',
      image: './haber_1.png',
    },
  ],
  en: [
    {
      id: 'v0.2.6',
      version: 'v0.2.6',
      date: '2026-06-09',
      title: 'Animated Pet Cosmetics Are Here!',
      body: `We have added a completely different category to the Solaris cosmetic world: you can now have animated pets with sound floating next to your character. After capes, wings, and hats, small companions are now in the Shop!

─────────────────────────────────
🐾  NEW: ANIMATED PETS
─────────────────────────────────

• 8 New Pets — Baby Ghast, Bombardier Creeper, Ball, Hoody Fox, Llama, Slingshot, Swag Pillager, and Twinkle Witch. Every one of them is a hand-crafted 3D model.

• Real Animation — Pets are not static; they play their own idle animations in a continuous loop. They sway, move, live. Blockbench keyframe animations are now played exactly the same in both the launcher preview and in-game.

• Accompanying the Character — Your pet floats and follows you on the top-left of your character; it stays in the air with a soft floating effect.

• Special Sounds — Every pet has its own unique sound. It plays when you equip it, and then repeats occasionally as ambient sound. In-game sounds fade with distance — meaning you only hear the pets of players near you.

─────────────────────────────────
🛍️  HOW TO GET THEM?
─────────────────────────────────

• Shop — You can preview all pets in 3D under Cosmetics → Pet tab, and rotate them when hovered. Purchase with Suncoin.

• Closet — Equip/unequip your pets with a single click from the Closet; changes are immediately reflected in the 3D preview and in-game.

─────────────────────────────────
✨  COSMETIC PREVIEW COMPLETELY RENEWED
─────────────────────────────────

In this version, we also rewrote the cape/wing/hat preview to be exactly the same as the in-game engine:

• HD & Animated Capes — HD and frame-based (animated) capes are now shown correctly without being reversed.

• Wings — They sit in the correct alignment on the back, they do not Clip into the body; they open and close with a natural wing-flapping motion.

• Hats — They are rendered as correct, error-free 3D models that wrap around the head.

─────────────────────────────────

Choose your new pet, bring your character to life! Do you think you missed a pet you like or did you notice a bug? You are always welcome to our Discord server.`,
      tag: 'update',
      image: './petupdate.png',
    },
    {
      id: 'v0.0.4',
      version: 'v0.0.4',
      date: '2026-05-19',
      title: 'Voice Calling, Audio Settings & Major Stability Update',
      body: `During the beta process, we evaluated feedback from our community and our own tests. With this update, a completely new voice communication layer has been added to Solaris Launcher, the existing social infrastructure has been fundamentally improved, and dozens of minor bugs have been fixed.

─────────────────────────────────
🎙️  NEW: P2P VOICE CALLING
─────────────────────────────────

• Instant Voice Call — Enter friend's profile, press "Call" button; a peer-to-peer encrypted voice connection is established directly over WebRTC. A Discord-like experience, entirely inside the launcher.

• Connection Across Different Networks — Thanks to STUN + TURN relay support, calls work smoothly even if both parties are on different home networks or mobile connections. The symmetric NAT barrier is now overcome.

• Microphone Mute — Mute/unmute with a single click during a call. Muting and unmuting occurs with a sound effect.

• Speaking Detection — Who is speaking is shown in real time; the avatar of the speaking party flashes.

• Incoming Call Notification — When your friend calls you, a call modal appears in the corner with a ringtone; reject or accept.

─────────────────────────────────
🔊  NEW: AUDIO SETTINGS
─────────────────────────────────

• Input / Output Device — All microphones and speakers on your computer are listed; you can easily select the one you want to use in the call.

• Noise Suppressor, Echo Cancellation, Automatic Gain Control — You can turn each on and off independently.

• Volume Control — Microphone and speaker volume levels can be adjusted with sliders; changes are instantly reflected in the ongoing call.

• Live Device Swap — You can switch to a different microphone while the call is in progress; the connection will not be lost.

─────────────────────────────────
💬  SOCIAL & MESSAGING IMPROVEMENTS
─────────────────────────────────

• Instant Message Delivery — No need to close and open the chat box; incoming messages now fall to the screen in real time. Fixed Zustand selector closure bug.

• Notification Sound — Fixed to play the correct sound file when a new message or friend request arrives.

• Online Status Reliability — Fixed the issue where friends still appeared "offline" when they logged into the launcher. Max delay reduced to 1 minute with status refresh every 60 seconds.

• Instant Presence Updates — Presence events incoming over WebSocket now reach all connected clients, even in multi-server environments.

─────────────────────────────────
🐛  FIXED BUGS
─────────────────────────────────

• Fixed the issue where the username appeared as "?" and avatar appeared as Steve at the end or beginning of a voice call — peer info is now displayed frozen during the exit animation.

• Fixed the issue where audio was not transmitted during voice calls made on different networks — ICE candidates received before the callee answers the call are no longer lost.

• Fixed screen clipping of the audio device selection panel; the panel now works as a two-column accordion opening in place.

─────────────────────────────────

Do you have a bug report or a suggestion? You are always welcome to our Discord server.`,
      tag: 'update',
      image: './voiceupdate.png',
    },
    {
      id: 'v0.0.1',
      version: 'v0.0.1',
      date: '2026-05-13',
      title: 'Solaris Launcher is in Open Beta!',
      body: `Solaris Launcher is now in open beta! You can download and start using this launcher developed specially for our community. Here is everything waiting for you:

─────────────────────────────────
🚀  GAME LAUNCH & PROFILE SYSTEM
─────────────────────────────────

• Multi-Profile Support — Profile system. Each profile carries its own Minecraft version, loader (Vanilla / Fabric / Forge), and mod/texture pack/shader set independently.

• Version Installer — All Minecraft versions are listed live from the Mojang manifest. You can install Vanilla, Fabric, and Forge with a single click, and freely select the version and loader version.

• Automatic Environment Setup — Before each launch, if the MC + loader installation of the selected profile is missing, it is automatically downloaded and configured; no separate step is required.

• Stop Button — You can stop the process at any time with the Stop button while the game is launching or running.

• Auto-Connect to Server — When you click "Play" from a server card, Minecraft opens and connects directly to that server; it does not drop to the Main Menu.

─────────────────────────────────
🧩  MOD & CONTENT MANAGEMENT
─────────────────────────────────

• Modrinth Browser — You can search, filter, and install thousands of mods, texture packs, and shaders with a single click inside the launcher. Every content automatically selects the compatible version according to the active profile version.

• Favorites — Mark the mods you like with the heart button; access them quickly from the "My Favorites" tab.

• Independent Folders Per Profile — Mods, texture packs, and shaders are stored in separate directories for each profile; when you change the profile, the launcher automatically updates the contents.

• SHA-512 Verification — Every downloaded mod goes through integrity verification; corrupted or modified files will not be installed.

─────────────────────────────────
🌐  COMMUNITY SERVERS (DISCOVER)
─────────────────────────────────

• Discover Page — Lists active servers shared by the community in real time; servers that send a heartbeat within 10 minutes are marked as "Active".

• Auto-Refresh — The Discover page refreshes in the background every 30 seconds; new servers appear without having to refresh the page.

• Join Modded Server — When you want to join a server with a mandatory mod list, the "Join Modded Server" modal opens. Once you approve the mods list, the required mods are automatically downloaded and the game is started.

• frpc Tunnel System — A single click creates an frpc tunnel to open your local Minecraft server to the public. A Cloudflare SRV record is automatically created; the connection address can be shared instantly.

• Local Server Manager — Install, start, and stop servers for Vanilla, Paper, Fabric, Forge, and more inside the launcher; watch the console output live.

─────────────────────────────────
👥  SOCIAL & FRIEND SYSTEM
─────────────────────────────────

• Friend System — Add friends, accept or reject requests; follow your friends' online / in-game / idle status instantly.

• Direct Messaging — Send private messages to your friends inside the launcher; typing notification and unread counter are supported.

• Real-Time Presence — Switch between Online, In-game, Idle, Do Not Disturb, and Invisible modes. Friends can see which server you are playing on and follow you live from the right sidebar.

• Discord Rich Presence — Your Solaris Launcher activity appears in Discord's "Playing now" section while the launcher is open. Oyundayken "Oyuna Katıl" butonu ile arkadaşların doğrudan sunucuna katılabilir.

─────────────────────────────────
⚙️  SETTINGS & PERSONALIZATION
─────────────────────────────────

• RAM & Resolution — Determine min/max RAM values allocated to the game with the slider; adjust window resolution and full screen mode.

• Close → System Tray — When you close the window, the launcher continues to run in the background. You can reach the tabs quickly from the tray icon.

• Launcher Import — If you are using Lunar Client, Badlion, Feather, or TLauncher, you can import your settings, mods, and texture packs to Solaris.

• Notifications — Desktop notifications for friend requests, incoming messages, and launcher updates; you can adjust which notification types you want to receive.

• Privacy — Set presence visibility to "Everyone", "Friends Only", or "Nobody".

─────────────────────────────────
🔄  AUTO UPDATE
─────────────────────────────────

• When a new version is released, an update notification appears in the launcher. Updates marked as "[mandatory]" are forced and cannot be skipped. When the download is complete, it is automatically installed as the launcher closes.

─────────────────────────────────

Solaris Launcher is completely free and developed specially for our community. Don't forget to join our Discord server for bug reports and suggestions!`,
      tag: 'announcement',
      image: './haber_1.png',
    },
  ]
};

export const BUILTIN_NEWS = new Proxy([], {
  get(target, prop) {
    const lang = getLanguage() || 'tr';
    const list = NEWS_DATA[lang] || NEWS_DATA['en'] || NEWS_DATA['tr'];
    const val = Reflect.get(list, prop);
    if (typeof val === 'function') {
      return val.bind(list);
    }
    return val;
  },
  ownKeys(target) {
    const lang = getLanguage() || 'tr';
    const list = NEWS_DATA[lang] || NEWS_DATA['en'] || NEWS_DATA['tr'];
    return Reflect.ownKeys(list);
  },
  getOwnPropertyDescriptor(target, prop) {
    const lang = getLanguage() || 'tr';
    const list = NEWS_DATA[lang] || NEWS_DATA['en'] || NEWS_DATA['tr'];
    return Reflect.getOwnPropertyDescriptor(list, prop);
  }
});

export const TAG_COLOR = {
  major:        { bg: 'rgba(168,85,247,0.18)',  color: '#c084fc' },
  güncelleme:   { bg: 'rgba(34,197,94,0.14)',   color: '#4ade80' },
  update:       { bg: 'rgba(34,197,94,0.14)',   color: '#4ade80' },
  düzeltme:     { bg: 'rgba(251,191,36,0.14)',  color: '#fbbf24' },
  fix:          { bg: 'rgba(251,191,36,0.14)',  color: '#fbbf24' },
  duyuru:       { bg: 'rgba(59,130,246,0.14)',  color: '#60a5fa' },
  announcement: { bg: 'rgba(59,130,246,0.14)',  color: '#60a5fa' },
  etkinlik:     { bg: 'rgba(239,68,68,0.14)',   color: '#f87171' },
  event:        { bg: 'rgba(239,68,68,0.14)',   color: '#f87171' },
};
