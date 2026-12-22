# Aset dan lisensi

Semua lisensi di bawah dibaca langsung di halaman atau berkas sumbernya pada 22 Desember 2026. Daftar ini juga menjadi isi halaman **Kredit**.

Status: **siap** = sudah diunduh dan diperiksa bentuknya. Perubahan yang ditulis "akan" dikerjakan mulai tahap 2 dan dicatat ulang setelah selesai.

## 1. Model anatomi

### 1a. Human Reference Atlas (HRA), tubuh pria

- **Dipakai sebagai ruang koordinat utama** (satuan meter, y ke atas, z ke depan)
- **Pembuat:** Kristen Browne dan Heidi Schlehlein (jantung: Kristen Browne). Peninjau paru: Gloria Pryhuber. Penerbit: HuBMAP. Data dasar: Visible Human Male, U.S. National Library of Medicine
- **Lisensi:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), dicek per organ
- **Diunduh dari:** repo rilis resmi [hubmapconsortium/ccf-releases](https://github.com/hubmapconsortium/ccf-releases), commit `b036a91`
- **Perubahan:** akan dikurangi jumlah segitiganya (3 LOD), dikompresi Meshopt, dan diberi material sendiri. Bentuk tidak diubah

| Organ | Model | DOI | Status |
|---|---|---|---|
| Paru (segmen, hilus, bronkus lobaris dan segmental) | Lung, Male v1.3 ([3DPX-021008](https://3d.nih.gov/entries/3DPX-021008)) | [HBM737.FFBT.876](https://doi.org/10.48539/HBM737.FFBT.876) | siap |
| Laring (7 tulang rawan) | Larynx, Male v1.0 | [HBM563.KGWS.679](https://doi.org/10.48539/HBM563.KGWS.679) | siap |
| Trakea dan karina | Trachea, Male v1.0 | [HBM969.WCCJ.636](https://doi.org/10.48539/HBM969.WCCJ.636) | siap |
| Bronkus utama | Main Bronchus, Male v1.0 | [HBM795.LVRX.842](https://doi.org/10.48539/HBM795.LVRX.842) | siap |
| Tonsil palatina kiri | Palatine Tonsil, Male, Left v1.0 | [HBM659.MMSP.248](https://doi.org/10.48539/HBM659.MMSP.248) | siap |
| Tonsil palatina kanan | Palatine Tonsil, Male, Right v1.0 | [HBM845.GXSC.628](https://doi.org/10.48539/HBM845.GXSC.628) | siap |
| Pembuluh darah (aorta, a./v. pulmonalis, v. kava) | Blood Vasculature, Male v1.2 | [HBM686.LBDQ.998](https://doi.org/10.48539/HBM686.LBDQ.998) | siap |
| Jantung (bilik, serambi, katup) | Heart, Male v1.2 | [HBM373.VSTV.568](https://doi.org/10.48539/HBM373.VSTV.568) | siap |
| Kulit (siluet dada) | Skin, Male v1.2 | [HBM369.SBSP.863](https://doi.org/10.48539/HBM369.SBSP.863) | siap |

### 1b. Respiratory System (Lungs), Visible Human Male

- **URL:** [3DPX-013408](https://3d.nih.gov/entries/3DPX-013408), NIH 3D
- **Pembuat:** Kristen Browne (NLM3D Project / NIAID)
- **Lisensi:** CC BY 4.0
- **Dipakai untuk:** otot laring dan pita suara, mukosa trakea, otot trakealis, serta peta normal dan displacement 4K. Bagian-bagian ini tidak ada di HRA
- **Perubahan:** akan disejajarkan ke ruang HRA (orang yang sama), dikurangi segitiganya, dan peta normalnya diubah ke KTX2
- **Status:** siap

### 1c. Paru tuberkulosis dari CT pasien

- **URL:** [3DPX-015583](https://3d.nih.gov/entries/3DPX-015583), "TB Portals - Case 312", NIH 3D
- **Pembuat:** Kristen Browne, NIAID TB Portals
- **Lisensi:** CC BY 4.0
- **Isi:** paru, bronkus, infiltrat, dan fokus pada **tiga waktu CT** pasien yang sama
- **Perubahan:** akan disejajarkan ke ruang HRA, dikompresi, dan diberi warna sesuai kunci warna situs
- **Status:** siap
- **Catatan:** entri ini juga memuat segmentasi buatan AI (`case312_ai_*`). Yang diunduh dan dipakai **hanya** segmentasi manual (`case312_manual_set1–3`). Halaman sumber tidak menyebut terapi pasien, jadi situs tidak akan menyebutnya sebagai "sesudah OAT"

### 1d. Z-Anatomy

- **URL:** [Z-Anatomy/Models-of-human-anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy), commit `4a317a3`
- **Pembuat:** Gauthier Kervyn dan Marcin Zielinski, diturunkan dari BodyParts3D
- **Lisensi:** [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). **Berkas model turunannya wajib berlisensi sama**
- **Atribusi yang diminta:** "Z-Anatomy - The libre 3D atlas of anatomy - CC-BY-SA 4.0" dan "BodyParts3D - The Database Center for Life Science"
- **Perubahan:** disejajarkan ke ruang HRA dengan transformasi afin dan lengkungan halus supaya rongga dadanya pas dengan paru HRA. Akan dikurangi segitiganya dan dikompresi
- **Status:** siap, 146 bagian

| Bagian | Isi |
|---|---|
| Rangka dada | 24 iga, 20 tulang rawan iga, sternum (3 bagian), vertebra C1–L3 dan diskus, klavikula, skapula |
| Otot napas | Diafragma, interkostal eksterna, interna, dan intima |
| Faring | Tiga otot konstriktor, palatofaringeus, stilofaringeus, nasofaring, orofaring, laringofaring, palatum mole, uvula, lidah, mukosa rongga hidung |
| Kepala | Maksila, mandibula, palatina, konka, septum, etmoid, sfenoid, oksipital, hioid |
| Pleura | Pleura |

Model telinga dalam (CC BY-NC-SA) dan ginjal (CC BY-NC) di berkas yang sama **tidak diambil**.

### 1e. BodyParts3D (sumber asal Z-Anatomy)

- **URL:** [dbarchive.biosciencedbc.jp/en/bodyparts3d](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html)
- **Lisensi:** CC BY 4.0 (halaman lisensi, diperbarui 27 Februari 2025). Sebelumnya CC BY-SA 2.1 Jepang
- **Atribusi:** "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"
- Tidak dipakai langsung. Dicantumkan karena Z-Anatomy diturunkan darinya

## 2. Ilustrasi yang dibuat dengan kode

Alveolus, kapiler, sel, silia, lendir, eritrosit, reseptor, molekul obat, dan partikel udara dibuat dengan kode di repo ini. Di layar selalu diberi label **"Ilustrasi, tidak sesuai skala"**.

## 3. Font dan pencahayaan

| Aset | Sumber | Lisensi |
|---|---|---|
| Poppins | [@fontsource/poppins](https://www.npmjs.com/package/@fontsource/poppins), The Poppins Project Authors | SIL OFL 1.1 |
| DM Sans | [@fontsource/dm-sans](https://www.npmjs.com/package/@fontsource/dm-sans), The DM Sans Project Authors | SIL OFL 1.1 |
| HDRI studio | [@pmndrs/assets](https://www.npmjs.com/package/@pmndrs/assets) 1.7.0, dari Poly Haven | CC0 1.0 |

## 4. Tidak dipakai

- **Gambar di dalam PDF** (OpenStax CC BY-NC-SA, Wikimedia, dan lain-lain). Situs hanya memakai teksnya
- **Model organ buatan AI**, termasuk segmentasi AI pada entri TB
