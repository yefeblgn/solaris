import { getLanguage } from '../i18n';

export const SPONSOR_SERVERS = [
  { id: 'knightnw', name: 'Knight Network', logo: './knwlogo.png',        host: 'play.knightnw.com',   port: 25565 },
  { id: 'dugecraft', name: 'DugeCraft',     logo: './dugecraftlogo.png',  host: 'oyna.dugecraft.com.tr', port: 25565 },
  { id: 'furymine', name: 'FuryMine',       logo: './furyminelogo.png',   host: 'play.furymine.com',   port: 25565 },
  { id: 'minetopya', name: 'MineTopya',     logo: './minetopya-logo.png', host: 'oyna.minetopya.com',  port: 25565 },
];

export const SERVERS = [
  {
    id: 'knightnw',
    featured: true,
    name: 'Knight Network',
    host: 'play.knightnw.com',
    port: 25565,
    language: 'tr',
    tr: {
      description: "Knight Network olarak 2018'den bu yana yoğun hayatın arasında biraz nefes almak isteyenler için sakin ve samimi bir oyun ortamı sunuyoruz. Burada acele yok, sadece keyifli anlar ve dostça bir paylaşım var.",
      longDescription: "Knight Network olarak 2018'den bu yana yoğun hayatın arasında biraz nefes almak isteyenler için sakin ve samimi bir oyun ortamı sunuyoruz. Burada acele yok, sadece keyifli anlar ve dostça bir paylaşım var."
    },
    en: {
      description: "Since 2018, as Knight Network, we offer a peaceful and friendly gaming environment for those who want to take a breath of fresh air amidst busy life. There is no rush here, only pleasant moments and friendly sharing.",
      longDescription: "Since 2018, as Knight Network, we offer a peaceful and friendly gaming environment for those who want to take a breath of fresh air amidst busy life. There is no rush here, only pleasant moments and friendly sharing."
    },
    get description() {
      const lang = getLanguage() || 'tr';
      return this[lang]?.description || this.en?.description || this.tr?.description;
    },
    get longDescription() {
      const lang = getLanguage() || 'tr';
      return this[lang]?.longDescription || this.en?.longDescription || this.tr?.longDescription;
    },
    image: './knightnw.png',
    logo: './knwlogo.png',
    website: 'https://knightnw.com/',
    tags: ['Survival', 'Skyblock', 'Factions'],
  },
  {
    id: 'dugecraft',
    featured: true,
    name: 'DugeCraft',
    host: 'oyna.dugecraft.com.tr',
    port: 25565,
    language: 'tr',
    tr: {
      description: 'DugeCraft Yeni Nesil Bir Çok Özellik Bulunduran Minecraft Towny & Skyblock Sunucusudur.',
      longDescription: 'DugeCraft Yeni Nesil Bir Çok Özellik Bulunduran Minecraft Towny & Skyblock Sunucusudur.'
    },
    en: {
      description: 'DugeCraft is a next-generation Minecraft Towny & Skyblock server featuring many rich properties.',
      longDescription: 'DugeCraft is a next-generation Minecraft Towny & Skyblock server featuring many rich properties.'
    },
    get description() {
      const lang = getLanguage() || 'tr';
      return this[lang]?.description || this.en?.description || this.tr?.description;
    },
    get longDescription() {
      const lang = getLanguage() || 'tr';
      return this[lang]?.longDescription || this.en?.longDescription || this.tr?.longDescription;
    },
    image: './dugecraft.png',
    logo: './dugecraftlogo.png',
    website: 'https://dugecraft.com.tr/',
    tags: ['Towny', 'Skyblock'],
  },
  {
    id: 'furymine',
    featured: true,
    name: 'FuryMine',
    host: 'play.furymine.com',
    port: 25565,
    language: 'tr',
    tr: {
      description: 'FuryMine, bireysel olarak yönetilen bir Minecraft SMP sunucusudur.',
      longDescription: 'Amacımız, oyunculara uzun ömürlü rekabet, gelişmiş ekonomi sistemi ve adil bir oyun deneyimi sunmaktır. Sunucu, Türkiye merkezli olarak faaliyet göstermektedir.'
    },
    en: {
      description: 'FuryMine is an individually managed Minecraft SMP server.',
      longDescription: 'Our goal is to offer players long-lasting competition, an advanced economy system, and a fair gaming experience. The server is based in Turkey.'
    },
    get description() {
      const lang = getLanguage() || 'tr';
      return this[lang]?.description || this.en?.description || this.tr?.description;
    },
    get longDescription() {
      const lang = getLanguage() || 'tr';
      return this[lang]?.longDescription || this.en?.longDescription || this.tr?.longDescription;
    },
    image: './furymine.png',
    logo: './furyminelogo.png',
    website: 'https://furymine.com/',
    tags: ['SMP'],
  },
  {
    id: 'minetopya',
    featured: true,
    name: 'MineTopya',
    host: 'oyna.minetopya.com',
    port: 25565,
    language: 'tr',
    tr: {
      description: 'Bizler, Minecraft tutkunlarını bir araya getiren, yenilikçi ve heyecan dolu bir Towny deneyimi sunan büyük bir topluluğuz!',
      longDescription: 'Bu eşsiz macerada yerini almak ve açılış heyecanına ortak olmak için hemen aramıza katıl!'
    },
    en: {
      description: 'We are a large community bringing Minecraft enthusiasts together, offering an innovative and exciting Towny experience!',
      longDescription: 'Join us now to take your place in this unique adventure and share the excitement of the grand opening!'
    },
    get description() {
      const lang = getLanguage() || 'tr';
      return this[lang]?.description || this.en?.description || this.tr?.description;
    },
    get longDescription() {
      const lang = getLanguage() || 'tr';
      return this[lang]?.longDescription || this.en?.longDescription || this.tr?.longDescription;
    },
    image: './minetopya.png',
    logo: './minetopya-logo.png',
    website: 'https://minetopya.com/',
    tags: ['Towny'],
  },
  {
    id: 'haycraft',
    featured: true,
    name: 'HayCraft',
    host: 'play.haycraft.net',
    port: 25565,
    language: 'tr',
    tr: {
      description: "Türkiye'nin en sürükleyici Minecraft sunucusuna katıl! 7/24 aktif, lagsız oyun keyfi ve benzersiz modlar seni bekliyor. Arkadaşlarını topla ve maceraya hemen başla!",
      longDescription: "Türkiye'nin en sürükleyici Minecraft sunucusuna katıl! 7/24 aktif, lagsız oyun keyfi ve benzersiz modlar seni bekliyor. Arkadaşlarını topla ve maceraya hemen başla!"
    },
    en: {
      description: "Join Turkey's most immersive Minecraft server! 24/7 active, lag-free gameplay and unique custom mods await you. Gather your friends and start the adventure now!",
      longDescription: "Join Turkey's most immersive Minecraft server! 24/7 active, lag-free gameplay and unique custom mods await you. Gather your friends and start the adventure now!"
    },
    get description() {
      const lang = getLanguage() || 'tr';
      return this[lang]?.description || this.en?.description || this.tr?.description;
    },
    get longDescription() {
      const lang = getLanguage() || 'tr';
      return this[lang]?.longDescription || this.en?.longDescription || this.tr?.longDescription;
    },
    image: './haycraft.png',
    logo: './haycraft-logo.png',
    website: 'https://haycraft.net/',
    tags: ['Skyblock'],
  },
];
