import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { reorder, quantize, resample } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
await MeshoptEncoder.ready; await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const [,, a, b, pos='14'] = process.argv; const d = await io.read(a)
await d.transform(resample(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: +pos, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8, quantizationVolume: 'mesh' }))
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
await io.write(b, d)
