# Listening files for Talk with Ask

Talk with Ask (`components/ask-live.tsx`) detects when a person starts and stops talking with the Silero voice
activity detector, running in the browser. These files are served by this application itself, never from another
site. They are copied unchanged from the published packages:

| File | From | License |
|---|---|---|
| `bundle.min.js`, `bundle.min.js.LICENSE.txt`, `vad.worklet.bundle.min.js` | `@ricky0123/vad-web` 0.0.31, `dist/` | ISC |
| `silero_vad_v5.onnx` | `@ricky0123/vad-web` 0.0.31, `dist/` (Silero VAD v5 model, snakers4/silero-vad) | MIT |
| `ort.wasm.min.js`, `ort-wasm-simd-threaded.mjs`, `ort-wasm-simd-threaded.wasm` | `onnxruntime-web` 1.31.1, `dist/` | MIT |

SHA-256 (checked by `tests/ask-live.test.ts`):

```
4b3f72db78dc5f65c0ba9047a9033581e15fe57810a3ac5742aca274d1702e1f  bundle.min.js
8a48fdc7429948a2fde3d29a84bb1a64c1f67b4ba578ccaa7548b7f989f06a74  vad.worklet.bundle.min.js
2623a2953f6ff3d2c1e61740c6cdb7168133479b267dfef114a4a3cc5bdd788f  silero_vad_v5.onnx
b8a78c408c40da65fdc8ba0846f7b2948e92a4c6d6b23cc8e4165e428ad95443  ort.wasm.min.js
30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3  ort-wasm-simd-threaded.mjs
4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d  ort-wasm-simd-threaded.wasm
```

To update: `npm pack @ricky0123/vad-web@<version> onnxruntime-web@<version>`, copy the same files from each
package's `dist/`, update the table and the checksums here and in the test, and try Talk with Ask on iPhone Safari
and desktop Chrome.
