# Configured browser workflow defects on 13 upstream projects

The installed TraceGrove 0.8.0 tarball caught all 13 planted functional defects on the repositories that needed setup in the November benchmark. Every healthy result passed. In every defective run, an unchanged workflow failed on the exact predicted value. A separate CLI invocation verified each evidence bundle. These are controlled regressions injected into disposable local checkouts.

The median measured time from a cached checkout to a verified defect was **31.9 seconds**, ranging from 20.8 to 76.6 seconds. This includes performing the checkout, declared upstream builds, applying the included workflow and fixtures, and running and verifying both controls. For retries the table sums time spent on all attempts. The timer excludes downloading the Git mirror, installing TraceGrove or Chromium, writing the workflows, and waiting between attempts. The package cache was warm. Three projects ran concurrently on the first pass. 2 projects needed a fresh retry after a healthy browser operation timed out under concurrent load. The [attempt records](functional-results.json) retain those initial outcomes.

| Repository | Planted defect | Expected → observed | Seconds |
| --- | --- | --- | ---: |
| [doublespeakgames/adarkroom](https://github.com/doublespeakgames/adarkroom/tree/1fada4620b6c66bd07bf15a3f1eb8223df8bc1d7) | Double the wood cost of stoking the fire | `stoke firewood1` → `stoke firewood2` | 35.6 |
| [jbt/markdown-editor](https://github.com/jbt/markdown-editor/tree/58aa8bfe18c5a30af2c6fb08221b00b841688dd9) | Show Markdown source in the preview instead of rendering it | `New Document\n` → `# New Document` | 34.0 |
| [SortableJS/Sortable](https://github.com/SortableJS/Sortable/tree/48b626bbc61afbb0f179730c1dd3cca3dcc8b788) | Apply a persisted sort order in reverse | `ReviewDraft` → `DraftReview` | 35.4 |
| [LeaVerou/cubic-bezier](https://github.com/LeaVerou/cubic-bezier/tree/a95f0a4674ef56eb760e0413276dc13d9a70f2fa) | Ignore the coordinates in the bookmark | `0,0,1,1` → `0,0,0,0` | 38.1 |
| [LeaVerou/bliss](https://github.com/LeaVerou/bliss/tree/497bd7b9c21774e5c154209a45d8ceb168715e03) | Drop text when assigning DOM properties | `Packed` → `(empty)` | 23.2 |
| [jackmoore/colorbox](https://github.com/jackmoore/colorbox/tree/d6490ea29cfe6ce80908011b52d5aff58114facc) | Label the modal dismissal button as a next action | `close` → `next` | 27.6 |
| [zenorocha/clipboard.js](https://github.com/zenorocha/clipboard.js/tree/899378dee9681dcf4cb3d702c23a3f3cd9f473d8) | Publish the operation name as the copied text | `42` → `copy` | 24.5 |
| [bigskysoftware/htmx](https://github.com/bigskysoftware/htmx/tree/51c3e67bcedc5568b2a968b079888f13aedf4eb7) | Serve stale content in a successful body swap | `A New Body, should still have a red border` → `Stale response` | 25.7 |
| [fengyuanchen/viewerjs](https://github.com/fengyuanchen/viewerjs/tree/b6ddf87b94b9e466409aa955e2991f99a84c5d7c) | Number the first gallery image from zero | `Cuo Na Lake (1/9)` → `Cuo Na Lake (0/9)` | 29.7 |
| [josdejong/jsoneditor](https://github.com/josdejong/jsoneditor/tree/85dfeee8129f2a47ca67d8475327f9e3716797d5) | Switch back to tree when the user selects form | `Form ▾` → `Tree ▾` | 76.6 |
| [josdejong/mathjs](https://github.com/josdejong/mathjs/tree/0f5c9095c38db71180a175990c73407db4a0db70) | Add one to the result of evaluating the expression | `42` → `43` | 31.9 |
| [jeresig/jquery.hotkeys](https://github.com/jeresig/jquery.hotkeys/tree/f24f1da275aab7881ab501055c256add6f690de4) | Normalize the pressed character to the wrong case | `Review opened` → `Waiting` | 20.8 |
| [niklasvh/html2canvas](https://github.com/niklasvh/html2canvas/tree/6020386bbeed60ad68e675fdcaa6220e292fd35a) | Paint element backgrounds black during canvas export | `22,100,49,255` → `0,0,0,255` | 57.4 |

Five workflows use a more specific observation point. Clipboard.js exposes the real success callback's text through an output element. Viewer.js checks the active image caption. The htmx response heading and the JSONEditor mode switcher receive stable IDs in both runs. The Markdown preview is read from its existing output element so that a malformed heading can still be observed. The [fault definitions](functional-faults.json) record each change. The separately measured default starter checks initial page identity.

From the TraceGrove checkout, use the benchmark's Python environment and an installed Chromium. An optional local mirror contains one Git checkout per repository basename. Omit `--cache` to fetch each pinned commit directly.

```sh
python benchmarks/adoption/functional-faults.py --work /tmp/tracegrove-functional \
  --cache /path/to/mirrors --cli /path/to/node_modules/tracegrove/dist/cli/main.js
```
