// Penghemat memori. Peramban HP menutup paksa halaman yang memakan memori terlalu banyak, padahal sebagian besar isinya salinan:
// gambar sumber tekstur tetap disimpan peramban walaupun kartu grafis sudah punya salinannya. Di sini salinan itu dibuang
// segera sesudah dikirim. Hasil gambarnya sama persis.
import * as THREE from 'three';

let R = null;
export const pakaiRenderer = (r) => {
  R = r; // sumber gambar sudah dibuang, jadi kalau kartu grafis kehilangan isinya, halaman dimuat ulang
  r.domElement.addEventListener('webglcontextrestored', () => location.reload());
};

/** Kosongkan kanvas sekarang juga; menunggu pembersih sampah terlalu lambat di Safari. */
export const kosongkan = (...c) => { for (const k of c) if (k) k.width = k.height = 0; };

const terkirim = (t) => t.version > 0 && R.properties.get(t).__version === t.version;
export function lepas(t) {
  const s = t.source, d = s.data; if (!d || d.dilepas || Array.isArray(d) || !terkirim(t)) return false; const { width, height } = d;
  if (d instanceof HTMLCanvasElement) kosongkan(d); else d.close?.(); s.data = { width, height, dilepas: true }; t.mipmaps.length = 0; return true;
}
/** Kirim tekstur ke kartu grafis sekarang, lalu buang sumbernya. */
export const kirim = (t) => { if (R) { R.initTexture(t); lepas(t); } return t; };

// Relief dan kilap digabung dalam satu tekstur: R = relief x, G = kekasaran, B = kelogaman, A = relief y. Relief z dihitung kembali di shader.
const asal = 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', potongan = THREE.ShaderChunk.normal_fragment_maps;
if (!potongan.includes(asal)) throw new Error('potongan shader relief berubah');
THREE.ShaderChunk.normal_fragment_maps = potongan.replace(asal, `#ifdef RELIEF_GABUNG
	vec3 mapN = vec3( texture2D( normalMap, vNormalMapUv ).ra * 2.0 - 1.0, 0.0 ); mapN.z = sqrt( clamp( 1.0 - dot( mapN.xy, mapN.xy ), 0.0, 1.0 ) );
	#else
	${asal}
	#endif`);
