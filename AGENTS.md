# Apex Atelier

- English is the main language for code, comments and docs. Every visible string needs English and Turkish. Keep README.tr.md in step with README.md, the roadmap included, and the .tr.md pages in docs with their English ones.
- `src/core` must never import a renderer. Read `src/core/CONTRACT.md` before changing it.
- Every dimension carries a source tag: fia, calc or rep. Never present a representative value as a rule. No team names, logos or liveries.
- Rendering is Three.js for now by user decision. Blender or another engine may replace it, so keep the split and the GLB export working.
- The WebGPU view in `src/view/gpu` is shelved and opens only with `?renderer=webgpu`. Keep it opening; new finishes need not be copied to it. Run `tools/check.mjs` and `tools/gpu.mjs`.
- Shapes are made in code; ask before downloading models, textures or tools.
- Look at real frames (`tools/look.mjs`) before calling a visual change done. Target: above 50 fps at 1280x720 on a GTX 1050. Tools force that chip; ordinary Chrome may use the Intel one, so say which was measured.
- Decisions and verified results go to AncalimonBrain (`D:/codex/AncalimonAILab/Brain`) through `beyin.py` note-read, note-edit and receipt. Never copy private notes here.
