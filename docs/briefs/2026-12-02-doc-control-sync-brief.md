# Brief: Document Control sinkron dengan Projects dan Data Overall (engineering)

**Repo:** Lucille biasa, `E:\Figtries\Prototype\Report`, branch `main` (sekarang `8301da7`).
**Sumber:** Indoturbine, commit `9bf6819` + `042438c` (2 Des 2026), sudah di `lucille/main`.
**Patch:** `2026-12-02-doc-control-sync.patch` di folder ini. Isinya `git diff f10efdd 042438c` tanpa `.claude/launch.json`.
- `f10efdd` di Indoturbine sama dengan `8301da7` di sini ("Plan per week").
- Satu baris konteks di `OverallMap.tsx` sudah disesuaikan ke import `CheckReason` milik Report.
- `git apply --check` lolos di `main` 8301da7.

## Model final (yang disepakati, jangan dibalik lagi)

**Peran**
- **Projects hanya titik awal / acuan.**
- **Document Control (DC)** adalah tempat engineering di-QC dan diedit bebas: rename, tambah, hapus.
- **Data Overall (DO)** hanya memegang disiplin utama sebagai activity.
  - Persennya dibaca dari DC dengan rumus yang sama (`subtreeDocsOf` + `percentOf`), sub-disiplin ikut.
  - Plan tetap dari tanggal plan.

**Struktur EDL**
- Setup › Disciplines punya dua pilihan:
  - **Follow the plan**: "Linked to Projects and Data Overall."
  - **Own disciplines**: "Not linked. Data Overall is typed by hand."
- Saat follow, EDL mencerminkan engineering plan, bersarang seperti di Projects (`planEngineeringTree`).
  - Yang masuk: setiap activity Engineering, dan setiap heading yang semua activity-nya Engineering.
  - Kind pada heading tidak dipercaya.
- **Heading engineering teratas tidak masuk** (satu level saja). Isinya jadi disiplin utama EDL; yang lebih dalam ikut bersarang.
- Setiap node tertaut lewat `wbs_nodes.linked_category_id`, heading juga.

**Dua arah**
- **Tambah disiplin utama di EDL** (saat follow) membuat activity Engineering baru di Projects, tertaut.
  - Jalurnya: `planNewDisciplines` di `lib/doc-actions.ts`, lewat `addRowAction` milik planner dan `setLeafKind` baru di `lib/kind-plan.ts`.
  - Letaknya sesudah engineering terakhir di plan.
  - Tanpa budget, seperti baris baru lain, jadi weight gate menahan angka sampai di-budget di Weights.
- **Sub-disiplin tetap milik DC.** Sub-disiplin tidak dibuat di Projects.
- **Banner (Update / Later, `components/dokumen/PlanSync.tsx`)** hanya menawarkan perubahan yang dibuat **di Projects** sejak Update terakhir:
  - activity baru, rename, pindah, hapus;
  - diukur terhadap snapshot `names` / `parents` di baris `edl_mode`;
  - perubahan DC sendiri tidak pernah ditawarkan balik;
  - tidak pernah diterapkan diam-diam.
- **DO boleh mengetik menimpa satu minggu.** Perubahan terbaru menang (`dc_override` di `audit_log`), dan kedua layar menyebut angka mana yang dihitung.
- Kartu Document Control di panel activity DO hanya muncul untuk activity yang tertaut, atau yang baru di Projects dan belum diambil (`ActivityLinks.waiting`).
- DO tidak punya kontrol link.

**UI (edit-edit terakhir)**
- **Tombol Cancel/Save dan Cancel/Add** sekarang full width, dua kolom, di bawah, dengan napas:
  - kelas: `grid grid-cols-2 gap-2.5`, tombol `h-11 w-full rounded-xl text-[15px]`;
  - tempatnya: kartu stage di `DocumentSheet`, AddLine di `RegisterSetup`, AddLine di `RegisterWorkbench`.
- **Teks kecil dikurangi dan dibuat jelas** (keluhan: "terlihat sangat ai"):
  - Subjudul Disciplines dihapus, begitu juga paragraf penjelasan follow.
  - Catatan di atas Add: "A new discipline is added to Projects too."
  - Pengingat kosong: "No documents yet."
  - Disabled: "No Engineering activity in Projects yet."
- **Baris builder Setup:**
  - disiplin dari plan diberi tanda **Linked** (ikon `Link2`);
  - nama bisa diedit di `textarea` satu baris (`[field-sizing:content] resize-none`, Enter diblok);
  - tombol X hapus tampil di semua baris;
  - Add a discipline selalu tampil.
- **Workbench:** chip **Linked** untuk grup dari plan. Rename dan Remove biasa untuk semua grup.
- **Chip nomor dan Types:** `min-h-11 py-1.5`, `line-clamp-2`, `title`, grid `grid-cols-1 min-[480px]:grid-cols-2`.
- **Settings:** `components/settings/EngineeringSource.tsx` dihapus dari `/settings`, karena pilihannya pindah ke Setup DC.

**Data**
- Tidak ada tabel atau kolom baru:
  - mode di `audit_log` (`edl_mode` dengan `{follows, fromPlan, was, names, parents}`, dan `dc_override`);
  - tautan di `wbs_nodes.linked_category_id`, yang sudah ada.
- Jadi tidak perlu migrasi, dan aman untuk snapshot Redis di deployment.

## File di patch

`AGENTS.md` (paragraf "Engineering in Data Overall follows the EDL"), `app/dokumen/[week]/data/page.tsx`, `app/dokumen/[week]/summary/page.tsx`, `app/settings/page.tsx`, `app/weekly/[week]/overall/page.tsx`, `components/dokumen/{DocumentSheet,PlanSync (baru),RegisterSetup,RegisterWorkbench}.tsx`, `components/settings/EngineeringSource.tsx` (dihapus), `components/weekly/{ActivityPanel,DocControlLinkCard (baru),OverallMap}.tsx`, `lib/{dashboard-db,doc-actions,kind-plan,progress-sqlite,register-shared,register}.ts`, spec dan plan `2026-12-02-data-overall-links-document-control*`, `scripts/verify-activity-link.ts` (baru), `scripts/_press-activity-link.mjs` (baru).

## Langkah

1. `cd E:\Figtries\Prototype\Report`, lalu `git apply "Claude outputs/2026-12-02-doc-control-sync.patch"`.
2. `npx tsc --noEmit` harus exit 0.
3. `node --import ./scripts/ts-resolve.mjs scripts/verify-activity-link.ts` harus berakhir "All passed".
   - Script ini jalan di salinan fixture `data/report.db`, data asli tidak tersentuh.
   - Cek yang harus lolos:
     - rename di DC tidak ditawarkan balik;
     - hapus di DC tidak ditawarkan balik;
     - activity baru di Projects ditawarkan;
     - heading teratas dilewati;
     - heading lebih dalam bersarang;
     - DC dan DO membaca persen yang sama.
4. Jalankan `next build`:
   - backup `tsconfig.json` dulu dan pulihkan sesudahnya;
   - pakai dist dir `.next-preview*` yang di-gitignore;
   - tulis output ke file dan echo `$?`, jangan lewat pipe.
5. Tekan manual di 390px dan desktop (gambar lewat `scripts/shoot.mjs`):
   - Setup › Disciplines › Follow the plan: disiplin utama = isi heading Engineering, bukan heading-nya.
   - Tambah disiplin utama di Setup: muncul sebagai activity Engineering di Projects, dan di DO dengan kartu DC.
   - Rename disiplin di DC: banner tidak muncul. Rename activity-nya di Projects: banner menawarkan rename.
   - Persen disiplin di DO sama dengan DC.
   - Tombol Cancel/Save dan Cancel/Add penuh, dua kolom, di bawah.
6. Commit hanya file fitur, tanpa `tsconfig.json`. Push ke `origin` hanya kalau user bilang.

## Verifikasi di Indoturbine (sudah dilakukan)

- `verify-activity-link.ts`: All passed, termasuk 10 disiplin × 56 minggu persen sama.
- `npx tsc --noEmit`: exit 0. `next build`: exit 0.
- Screenshot 390px dan desktop untuk Setup, Workbench dan kartu stage sudah dicek.

## Catatan

- Kalau proyek di Report punya activity Engineering yang heading-nya baru jadi leaf, banner akan menawarkannya sebagai baru. Itu benar: Update untuk mengambil, Later untuk menunda.
- Deploy Vercel belum dicek.
