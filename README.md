# BPJS Bridging Monitor (BBM)

Dashboard Realtime Monitor Bridging BPJS Kesehatan dengan visualisasi Real-Time Bar History, Uptime tracking, and Latency analytics.

**Author**: Nico ([nicoaramy.com](https://nicoaramy.com))  
**Website**: [https://nicoaramy.com](https://nicoaramy.com)

---

## Fitur Utama

- **Real-Time API Monitor Bar History**: Status bar riwayat per-menit / real-time ping history (seperti status bar Datadog / Better Stack).
- **Endpoint Status Cards**: Dilengkapi mini bar latency history per masing-masing endpoint BPJS.
- **Auto Health Check & Ping**: Monitoring otomatis dengan interval waktu yang dapat diatur (10s, 30s, 60s).
- **Interactive Endpoint Inspector & Tester**: Uji coba request langsung ke server BPJS dengan parameter dinamis.
- **Credentials Vault**: Penyimpanan aman ConsID, SecretKey, dan UserKey di localStorage browser.
- **Modern Cyber / Clean UI**: Tampilan modern dengan mode gelap / terang, kartu metrik KPI, dan visualisasi status yang intuitif.

## Tech Stack

- **Framework**: Vite + React 18 + TypeScript
- **Styling**: Tailwind CSS + Shadcn UI
- **Icons**: Lucide React
- **State & Query**: TanStack Query v5

## Cara Menjalankan

```sh
# 1. Install dependencies
npm install

# 2. Jalankan development server
npm run dev

# 3. Build untuk produksi
npm run build
```
