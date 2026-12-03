# CV Analyze

Platform analisis CV berbasis AI (Gemini) dengan tema cyberpunk. Menghitung estimasi skor ATS, menemukan kekuatan, missing keywords, saran perbaikan, dan rekomendasi posisi pekerjaan.

## Fitur

- Upload CV **PDF / DOCX / TXT** (maksimal 5 MB) — teks diekstrak di server.
- Tempel teks CV secara manual.
- Analisis kecocokan dengan deskripsi lowongan target.
- Laporan ATS: skor, ringkasan, strengths, missing keywords, suggestions, rekomendasi peran.
- Komentar pengunjung (Supabase) dengan rate limit.

## Menjalankan

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

## Konfigurasi

Salin `.env.example` menjadi `.env.local`, lalu isi:

| Variabel | Keterangan |
| --- | --- |
| `GEMINI_API_KEY` | **Wajib.** API key dari [Google AI Studio](https://aistudio.google.com/apikey). |
| `GEMINI_MODEL` | Opsional. Default `gemini-3.6-flash`. |
| `NEXT_PUBLIC_SUPABASE_URL` | Base URL project Supabase **tanpa** `/rest/v1`. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon/publishable key Supabase. |

Tanpa `GEMINI_API_KEY`, endpoint analisis akan mengembalikan pesan konfigurasi yang jelas (tidak ada hasil palsu).

### Tabel Supabase

Fitur komentar membutuhkan tabel `visitor_comments`:

```sql
create table public.visitor_comments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) <= 60),
  comment text not null check (char_length(comment) <= 500)
);

alter table public.visitor_comments enable row level security;

create policy "Public can read comments"
  on public.visitor_comments for select using (true);

create policy "Public can insert comments"
  on public.visitor_comments for insert with check (true);
```

Jika Supabase tidak dikonfigurasi/tidak dapat dihubungi, bagian komentar memakai contoh statis dan pengiriman komentar menampilkan pesan error.

## Catatan Teknis

- Ekstraksi PDF memakai `unpdf`, DOCX memakai `mammoth` (Node.js runtime).
- Batas: CV 40.000 karakter, deskripsi lowongan 8.000 karakter.
- Rate limit in-memory: analisis 10×/10 menit, komentar 5×/menit per IP. Untuk deployment multi-instance, ganti dengan Redis/Upstash.
- `npm run build` dan `npm run lint` sudah bersih.
