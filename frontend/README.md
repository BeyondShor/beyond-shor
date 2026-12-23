# Frontend von beyond-shor.eu

Next.js-Anwendung (App Router, TypeScript, Tailwind CSS) mit deutscher und englischer Oberfläche.
Inhalte kommen aus Strapi; Playground, PKI-Playground, RBE-Demo und Verifier laufen vollständig im Browser.

| Ordner | Inhalt |
|---|---|
| `app/[locale]/` | Seiten: Blog, Playground, PKI und RBE, PQC-Lagebild, CBOM, Timeline, Newsletter, Verifier |
| `components/` | UI-Komponenten |
| `lib/` | API-Clients, Kryptografie-Helfer, Signaturprüfung, ShorSight-Modell |
| `messages/` | Texte (`de.json`, `en.json`) |
| `workers/` | Web Worker für rechenintensive Verfahren |
| `public/` | statische Dateien, `cbom.json`/`cbom.sig`, eingebettete ShorSight-Oberfläche |

```bash
pnpm install
pnpm dev          # http://localhost:3000, erwartet ein erreichbares Strapi
pnpm test         # Unit-Tests (Vitest)
pnpm build
```

Das Repository ist zur Einsicht und als Referenz veröffentlicht, nicht als betriebsbereite lokale
Installation. Ohne Strapi und die Umgebungsvariablen in `.env.local` bleiben die meisten Seiten leer.
