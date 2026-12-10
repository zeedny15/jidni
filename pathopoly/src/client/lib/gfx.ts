/** Status dukungan WebGL di perangkat ini (diisi saat layar pemuatan) */
let webgl: boolean | null = null;
export const getWebGL = () => webgl;
export const setWebGL = (v: boolean) => {
  webgl = v;
};
export function detectWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
