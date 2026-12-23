import * as THREE from 'three';

/** Tipe piksel untuk target render HDR: setengah-float bila perangkat bisa menulis ke float, selain itu 8-bit supaya gambar tetap berwarna. */
export const tipeHDR = (renderer) => (renderer.getContext().getExtension('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType);
