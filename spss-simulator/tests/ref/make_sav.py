"""Membuat berkas .sav acuan dengan pyreadstat (ReadStat) untuk menguji pembaca .sav.
Jalankan: python3 tests/ref/make_sav.py"""
import pandas as pd, numpy as np, pyreadstat
df = pd.DataFrame({
    'id': [1, 2, 3, 4, 5],
    'jenis_kelamin_responden': [1, 2, 2, 1, 2],
    'skor': [12.5, np.nan, 7.25, 99, 15.0],
    'nama': ['Budi', 'Siti Aminah', '', 'Rahmat Hidayat Saputra Wibowo', 'Ani'],
})
meta_labels = ['Nomor', 'Jenis kelamin responden', 'Skor total', 'Nama responden']
pyreadstat.write_sav(df, 'tests/fixtures/pyreadstat.sav', column_labels=meta_labels,
                     variable_value_labels={'jenis_kelamin_responden': {1: 'Laki-laki', 2: 'Perempuan'}},
                     missing_ranges={'skor': [99]}, variable_measure={'jenis_kelamin_responden': 'nominal', 'skor': 'scale', 'id': 'nominal', 'nama': 'nominal'},
                     file_label='Uji pembaca SAV')
print('ok')
