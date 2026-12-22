"""Ambil bagian yang diperlukan dari Z-Anatomy (Startup.blend) menjadi satu GLB.

Pakai: <python dengan modul bpy> -I scripts/ambil_zanatomy.py <Startup.blend> <keluaran.glb>
Skrip di dalam .blend tidak dijalankan. Bentuk tidak diubah: modifier bawaan berkas
diterapkan apa adanya, dan nama objek aslinya dipertahankan.

Telinga dalam dan ginjal di Z-Anatomy berlisensi non-komersial, jadi tidak pernah diambil.
"""
import re
import sys

import bpy

URUT = "First Second Third Fourth Fifth Sixth Seventh Eighth Ninth Tenth Eleventh Twelfth".split()
SISI = ("l", "r")
AMBIL = {
    "iga": [f"{u} rib.{s}" for u in URUT for s in SISI],
    "tulang_rawan_iga": [f"Costal cartilage of {u.lower()} rib.{s}" for u in URUT[:10] for s in SISI],
    "sternum": ["Manubrium of sternum", "Body of sternum", "Xiphoid process"],
    "vertebra": [f"Vertebra C{i}" for i in range(3, 8)] + [f"Vertebra T{i}" for i in range(1, 13)]
    + [f"Vertebra L{i}" for i in (1, 2, 3)] + ["Atlas (C1)", "Axis (C2)"],
    "diskus": [f"Intervertebral disc T{i}-T{i + 1}" for i in range(1, 12)]
    + [f"Intervertebral disc C{i}-C{i + 1}" for i in range(2, 7)]
    + ["Intervertebral disc C7-T1", "Intervertebral disc T12-L1", "Intervertebral disc L1-L2",
       "Intervertebral disc L2-L3"],
    "klavikula_skapula": [f"{n}.{s}" for n in ("Clavicle", "Scapula") for s in SISI],
    "diafragma": ["Diaphragm"],
    "interkostal": [f"{n} intercostal muscles.{s}" for n in ("External", "Internal", "Innermost") for s in SISI],
    "faring": [f"{n}.{s}" for n in ("Superior pharyngeal constrictor", "Middle pharyngeal constrictor",
                                    "Inferior pharyngeal constrictor", "Palatopharyngeus muscle",
                                    "Stylopharyngeus muscle") for s in SISI]
    + ["Nasopharynx", "Oropharynx", "Laryngopharynx", "Soft palate", "Uvula of palate", "Tongue",
       "Mucosa of nasal cavity"],
    "kepala": ["Maxilla.l", "Maxilla.r", "Mandible", "Palatine bone.l", "Palatine bone.r", "Vomer",
               "Inferior nasal concha bone.l", "Inferior nasal concha bone.r", "Nasal bone.l", "Nasal bone.r",
               "Nasal septal cartilage", "Ethmoid bone", "Sphenoid bone", "Occipital bone",
               "Hyoid bone"],
    "pleura": ["Pleura"],
    "acuan": ["Trachea", "Thyroid cartilage", "Cricoid cartilage", "Epiglottis", "Superior lobe of left lung",
              "Inferior lobe of left lung", "Superior lobe of right lung", "Middle lobe of right lung",
              "Inferior lobe of right lung", "Left atrium", "Right atrium", "Left ventricle", "Right ventricle"],
}

asal, tujuan = sys.argv[-2:]
bpy.ops.wm.open_mainfile(filepath=asal, load_ui=False, use_scripts=False)
dg = bpy.context.evaluated_depsgraph_get()
baru, hilang = [], []
for kelompok, nama2 in AMBIL.items():
    for nama in nama2:
        o = bpy.data.objects.get(nama)
        if o is None or o.type != "MESH" or not o.data.polygons:
            hilang.append(nama)
            continue
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0:
            me.flip_normals()
        me.materials.clear()
        n = bpy.data.objects.new(f"{kelompok}__{re.sub('[^A-Za-z0-9]+', '_', nama)}", me)
        baru.append(n)
ad = bpy.data.scenes.new("ekspor")
for n in baru:
    ad.collection.objects.link(n)
bpy.context.window.scene = ad
bpy.ops.export_scene.gltf(filepath=tujuan, export_format="GLB", use_active_scene=True, export_yup=True,
                          export_materials="NONE", export_animations=False, export_apply=False,
                          export_texcoords=False)
print("TERAMBIL", len(baru), "TIDAK ADA", hilang)
