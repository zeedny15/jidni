# Atribusi dan lisensi media

Rincian per berkas, termasuk tautan ke setiap kasus radiologi dan kode preparat, ditampilkan pada halaman `/sumber`.

| Media | Sumber | Lisensi | Perubahan |
| --- | --- | --- | --- |
| Model anatomi (`public/models`) | [BodyParts3D](https://lifesciencedb.jp/bp3d/), © The Database Center for Life Science | [CC BY-SA 2.1 Jepang](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en) | Disederhanakan, dihaluskan, dibagi menjadi segmen, dikompresi. **Turunan ini juga berlisensi CC BY-SA 2.1 Jepang** |
| Suara dewasa | [HF_Lung_V1](https://gitlab.com/techsupportHF/HF_Lung_V1), Hsu FS, dkk. | CC BY 4.0 | Penghilangan DC, resampling, normalisasi puncak, fade 30 ms |
| Suara trakea | [HF_Tracheal_V1](https://gitlab.com/techsupportHF/HF_Tracheal_V1), Hsu FS, dkk. | **CC BY-NC 4.0** | Sama seperti di atas |
| Suara anak | [SPRSound](https://github.com/SJTU-YONGFU-RESEARCH-GRP/SPRSound), Zhang Q, dkk. | CC BY 4.0 | Sama seperti di atas |
| Foto toraks | [covid-chestxray-dataset](https://github.com/ieee8023/covid-chestxray-dataset), Cohen JP, dkk. | Per gambar, sebagian besar **CC BY-NC-SA** | Diperkecil dan dikonversi ke WebP |
| CT toraks | [National Lung Screening Trial](https://doi.org/10.7937/TCIA.HMQ8-J677) melalui NCI Imaging Data Commons | CC BY 4.0 | Dikonversi ke 8 bit dan diperkecil |
| Histologi normal dan sebagian patologi | [GTEx](https://doi.org/10.5281/zenodo.11099099) melalui NCI Imaging Data Commons | CC BY 4.0 | Dipotong pada area minat |
| Histologi karsinoma | [TCGA](https://portal.gdc.cancer.gov/) melalui NCI Imaging Data Commons | CC BY 3.0 | Dipotong pada area minat |
| Trakea utuh (`trakea.webp`) | Alexander Klepnev, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:%D0%93%D0%B8%D1%81%D1%82%D0%BE%D0%BB%D0%BE%D0%B3%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B8%D0%B9_%D0%BF%D1%80%D0%B5%D0%BF%D0%B0%D1%80%D0%B0%D1%82._%D0%A2%D1%80%D0%B0%D1%85%D0%B5%D1%8F.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Diperkecil, diputar, dipotong, dikonversi ke WebP |
| Dinding trakea (`trakea-dinding.webp`) | Magscope, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Trachea_(mammal)_histology_cross-section.png) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Diperkecil dan dikonversi ke WebP. **Tetap berlisensi CC BY-SA 4.0** |
| Tuberkulosis, dua foto (`tb.webp`, `tb-sel.webp`) | CoRus13, [pembesaran lemah](https://commons.wikimedia.org/wiki/File:Pulmonary_tuberculosis,_low_mag.jpg) dan [sedang](https://commons.wikimedia.org/wiki/File:Pulmonary_tuberculosis,_intermed_mag.jpg), Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Diperkecil dan dikonversi ke WebP. **Tetap berlisensi CC BY-SA 4.0** |

## Dibuat untuk Respi Jidni

- Suara bronkial, bronkovesikular, dan gesekan pleura: sintesis akustik, bukan rekaman pasien.
- Pleura, karina, konka, struktur mikro, dan adegan molekuler 3D: rekonstruksi prosedural.

## Perangkat lunak

Next.js, React, Three.js, React Three Fiber, Drei, Radix UI, Tailwind CSS, Zustand, Motion, dan Supabase JS berlisensi MIT. Postprocessing berlisensi Zlib. Lucide berlisensi ISC. Huruf Inter, Manrope, dan Geist Mono berlisensi SIL OFL 1.1.
