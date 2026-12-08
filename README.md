# Senja Soccer — Sepak Bola 5 lawan 5

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mocherfantri/senja-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mocherfantri/senja-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

> Repo ini adalah entri untuk bounty make.fun
> "Make the best soccer game".

Game sepak bola 2D berbahasa Indonesia, dibuat dari file statis
(HTML/CSS/JS murni, tanpa library dan tanpa network). SENJA FC melawan
FAJAR FC, 5 lawan 5, 90 menit pertandingan dalam 2 menit nyata.
Dimainkan di browser desktop dengan keyboard dan mouse.

## Cara main

- **WASD / Panah** — gerakkan pemain aktif (lingkaran putih).
- **SPASI** — oper ke rekan setim yang paling terbuka.
- **S** — tembak ke gawang (bola naik, lalu jatuh).
- **Klik mouse** — oper ke titik yang diklik.
- **SHIFT** — sprint (pakai stamina; habis = lari melambat).
- **Q** — ganti pemain aktif ke yang terdekat dengan bola.
- **P** — jeda, **R** — ulang, **M** — suara.

Rekan setim membuka ruang, lawan menekan dan merebut, kiper menjaga
gawang dan menangkap bola. Gol disambut sorakan penonton, konfeti, dan
spanduk GOOOL! — lalu kick-off lagi. Pertandingan berakhir di menit 90.

## Menjalankan

Sajikan folder `game/` dengan server statis apa pun, lalu buka
`http://localhost:8080` di browser desktop:

```sh
node serve.ts
```

Untuk screenshot, game mendukung `?shot=start|play|goal|end`
(kick-off, tengah laga, selebrasi gol, full time).

## Menyerahkan

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` menyalin `game/` dan `screenshots/` ke direktori output dan
menulis `dossier.json` dengan pustaka `vendor/makefun-game.ts`.

## Struktur

- `game/index.html` — kanvas dan tata letak
- `game/styles.css` — tampilan halaman
- `game/src/config.js` — semua angka tuning: lapangan, tim, kecepatan, stamina
- `game/src/audio.js` — semua suara disintesis WebAudio, tanpa file audio
- `game/src/input.js` — keyboard + mouse
- `game/src/physics.js` — gerak pemain, bola, pantulan tiang, gol
- `game/src/ai.js` — otak rekan, lawan, dan kiper
- `game/src/render.js` — semua gambar: tribun, lapangan, pemain, bola, skor
- `game/src/game.js` — aturan laga: jam, gol, kick-in, stamina, pergantian
- `game/src/main.js` — loop frame + preset `?shot=`
- `main.ts` — program penyerahan
- `screenshots/` — 4 screenshot render asli dari game

## Lisensi

MIT — lihat `LICENSE`.
