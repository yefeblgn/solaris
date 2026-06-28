# 🪐 Solaris Launcher

[![License](https://img.shields.io/badge/License-Proprietary-red.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows-blue.svg)](#)
[![Version](https://img.shields.io/badge/Version-2.9.2-purple.svg)](#)
[![Minecraft](https://img.shields.io/badge/Minecraft-1.21.x-green.svg)](#)

Solaris Launcher is a modern, premium, and feature-rich desktop launcher for Minecraft built with **Electron**, **React**, and **Vite**. It features a state-of-the-art monochrome aesthetic UI, advanced profile management, integrated mod synchronization, and built-in voice communication layers designed for a seamless gaming experience.

> [!IMPORTANT]
> **License Restrictions**: This repository is published as a **Source-Available** release for educational and personal review purposes only. **Redistribution, selling, commercial exploitation, or rebranding of this software is strictly prohibited** under the terms of the [LICENSE](./LICENSE).

---

## 🔗 Connect & Links

### 🪐 Solaris Project
[![Website](https://img.shields.io/badge/Solaris_Website-solarislauncher.com-12100E?style=for-the-badge&logo=google-chrome&logoColor=white)](https://solarislauncher.com)
[![Discord](https://img.shields.io/badge/Discord-Join%20Server-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/solarislauncher)
[![Instagram](https://img.shields.io/badge/Instagram-Solaris-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://instagram.com/solarislauncher)

### 💻 Developer (yefeblgn)
[![Website](https://img.shields.io/badge/yefeblgn.net-12100E?style=for-the-badge&logo=google-chrome&logoColor=white)](https://yefeblgn.net)
[![GitHub](https://img.shields.io/badge/GitHub-Profile-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/yefeblgn)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Profile-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://linkedin.com/in/yefeblgn)
[![Instagram](https://img.shields.io/badge/Instagram-yefeblgn-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://instagram.com/yefeblgn)

---

## ✨ Features

- **Modern Monochrome UI**: A sleek, dark-themed user interface with fluid animations, custom modals, and premium styling.
- **Entitlement-based Mod Synchronization**: Syncs version-specific mods automatically with the server before launching.
- **CurseForge & Modrinth Integration**: Browse, search, and install mods, shaders, and resource packs directly inside the launcher.
- **Bespoke Profile Management**: Manage multiple local game profiles with custom arguments, directories, and Minecraft versions.
- **Embedded WebRTC Voice Call**: High-fidelity voice call room integrations and audio device management built natively.
- **Integrated Cosmetics Store**: Native 3D skin viewer with cape, wing, and accessory previews.

---

## 🚀 Quick Start

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) (v18 or higher) and [npm](https://www.npmjs.com/) installed on your machine.

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/yefeblgn/SolarisLauncher.git
   cd SolarisLauncher
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   Create a `.env.development` file in the root directory with the following variables:
   ```env
   VITE_API_BASE=https://api.example.com/api/v1
   VITE_WS_URL=wss://api.example.com/ws
   ```

### Running in Development
Start the Vite dev server and launch the Electron application:
```bash
npm run dev
```

### Building for Production
To bundle the frontend and compile the installer for Windows:
```bash
npm run build
```

---

## 🔒 License & Usage Rights

This software is distributed under a proprietary license. 
- You **may** download, compile, and run the software for personal, non-commercial use.
- You **may not** redistribute the source code or binaries, host modifications publicly, or use any part of the project for commercial gain.
- For full details, please refer to the [LICENSE](./LICENSE) file.

---

# 🪐 Solaris Launcher (Türkçe)

Solaris Launcher, **Electron**, **React** ve **Vite** teknolojileriyle geliştirilmiş, Minecraft için gelişmiş ve modern bir masaüstü başlatıcıdır (launcher).

> [!IMPORTANT]
> **Lisans Kısıtlamaları**: Bu yazılım **Kaynak Kodu Açık (Source-Available)** bir şekilde yalnızca kişisel inceleme ve eğitim amacıyla paylaşılmıştır. Kodların veya derlenmiş sürümlerinin **yeniden dağıtılması, satılması, ticari amaçla kullanılması veya başka bir marka adı altında paylaşılması kesinlikle yasaktır.** Detaylar için [LICENSE](./LICENSE) dosyasına göz atabilirsiniz.

### 🌟 Öne Çıkan Özellikler
- **Monokrom Arayüz**: Akıcı animasyonlara ve premium detaylara sahip modern karanlık tema.
- **Entegre Mod Tarayıcı**: CurseForge ve Modrinth kütüphanelerine doğrudan launcher içerisinden erişim.
- **Mod Senkronizasyonu**: Sunucu ile uyumlu oyun versiyonundaki modları otomatik eşleme ve indirme.
- **Gelişmiş Profil Yönetimi**: Özel dizinler, sürüm ve Java parametre ayarları.
- **Dahili WebRTC Sesli Sohbet**: Launcher içi sesli iletişim odaları ve cihaz yönetimi.
- **Kozmetik Mağazası**: Pelerin, kanat ve 3D kozmetik önizlemeli skin görüntüleyici.
