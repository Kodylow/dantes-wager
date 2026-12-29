# Real assets and motion in the browser
Researched and proved on 2026-12-29. This follows `verification-and-assets.md` and does not repeat it. "Proved" means it was downloaded and run here, and its result is in the game's files. How to use it: `tools/assets/README.md`.

## What we chose
| Need | Choice | Why | State |
|---|---|---|---|
| Bodies, weapons, props | [Objaverse](https://huggingface.co/datasets/allenai/objaverse): about 800,000 Sketchfab models, 704,846 of them CC-BY and 3,465 CC0, each with author and licence | No account, no price, scripted search. Textures stop at 1,024 pixels | Proved: hero, umbra, two swords |
| Stone, ground, walls | [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), CC0 | Film-quality scans up to 8K, open API | Proved: the court of Dis |
| Fitting, draping, simplifying, rigging | [Blender as a Python module](https://pypi.org/project/bpy/), 5.3.1 | Cloth simulation, heat weights and decimation with no screen | Proved |
| Motion | [NVIDIA Kimodo](https://github.com/nv-tlabs/kimodo), Apache-2.0 code, open weights that allow commercial use, trained on 700 hours of captured motion | Takes a sentence and also the exact path of a hand. Runs on a CPU | Proved: over 80 clips |
| Walks | [100STYLE](https://www.ianxmason.com/100style/), CC BY 4.0, recorded | Strides with real weight. Its runs are slow, so charges use Kimodo's | Proved |
| Shrinking | [glTF Transform](https://gltf-transform.dev): WebP and Meshopt | Hero from 36 MB to 5 MB; 13 blows in 0.18 MB | Proved |

## What we learnt
- **A sentence is not enough for a sword.** The motion model has no idea of a blade. From words alone the body was good and the sword pointed anywhere. Giving it the path of the hand for every third frame, and every frame near contact, put the hand within 6 to 9 cm of the path on average, and the hips and feet followed. A last step closes the gap exactly.
- **It must be a sentence.** The model ignores a prompt that has no capital letter and no full stop. Nothing says so; it just gives you an idle man.
- **It does what the prompt ends with.** "Drops to a knee, then falls dead" falls dead at once. Ask for one state, and do the fall afterwards.
- **Two men cannot be generated together, so lock them after.** Each is moved alone near his drawn path; `pairs.py` then puts hand on throat and blade through palm to within a few centimetres. Where a body is held or helpless (hanging, nailed down, kneeling dead) a pose written by hand beats the model.
- **A sculpture without a skeleton is as good as one with.** A sealed shell of the body gives the weights, and a rule that skin may only follow a limb it can walk to stops arms from tearing the ribs.
- **One skeleton for all.** Every body stands in the same T with no rotations, so each clip plays on each body and each new body has every move at once.
- **Join, don't look for the perfect model.** No free model was our Dante. A guard's leather, another author's hood and a cloak draped here were.
- **Shininess sells the metal, and needs something to reflect.** The umbra is black in an empty scene and frightening beside a fire.

## Looked at and left
| | Why |
|---|---|
| Mixamo, Megascans | Licences do not let a public repository pass the files on |
| [Bones-SEED](https://huggingface.co/datasets/bones-studio/seed) motion capture | Needs an account. The same studio's capture trained Kimodo |
| CMU motion capture | Free, but two short sword sessions, noisy hands |
| [TRELLIS.2](https://github.com/microsoft/TRELLIS.2) image to 3D, MIT | Works, but the free queue without an account ran out at once. Best next step for creatures nobody has modelled |
| Gaussian splats | Beautiful still places. They take no light from our fires and cast no shadows, and one alone is tens of megabytes |
| Another engine | Nothing found draws more in a browser than three.js on WebGPU, and the picture above came from assets, light and motion, not the engine |

## Worth an account or money
Nothing here blocks us. In order of what it would add:
| | Cost | What it buys |
|---|---|---|
| A HuggingFace account token | Free | A daily allowance of TRELLIS.2 and image models: one-off demons, statues and faces of stone; and the Bones-SEED capture |
| An hour or two on a rented GPU | A few dollars, not priced yet | The same models with no queue, and motion takes in seconds in place of a minute |
| Meshy, one month | $20 to $100 ([prices](https://meshy.ai/pricing)) | Polished image-to-3D with rigging, privately owned results |
| A combat animator for finishers | By the day | Better acting than ours in the locked finishers. We lock the hands ourselves now |

## Not proved
- Speed on a real graphics card or phone. Everything here was seen in software drawing.
- Whether players tell generated motion from captured motion. Nobody but Claude has judged it.
