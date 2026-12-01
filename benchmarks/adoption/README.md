# External repository adoption benchmark

This corpus exercises 25 browser applications and library demos, plus four HTTP or full-stack application examples. Each case names an upstream Git commit, its real entry point, the workflow being tested, and any setup it needs. The case range includes standalone pages, Vite output, legacy jQuery demos, a Flask factory-compatible runtime, FastAPI and Express.

## Run it

Use Node 22.22 or later in the 22.x series, Git, Python with PyYAML and network access to GitHub and the listed package registries. From the TraceGrove checkout:

```sh
npm ci && npm run build
node dist/cli/main.js setup browsers
python3 -m venv /tmp/tracegrove-adoption-python
/tmp/tracegrove-adoption-python/bin/pip install PyYAML fastapi uvicorn flask flasgger decorator Brotli
export TRACEGROVE_PYTHON=/tmp/tracegrove-adoption-python/bin/python
"$TRACEGROVE_PYTHON" benchmarks/adoption/run.py --work /tmp/tracegrove-adoption-results
```

Use `--repo bigskysoftware/htmx` to select a single case, or `--jobs 4` to run four disposable checkouts at a time. Each requested repository needs a fresh output directory. A local clone cache can be supplied with `--cache`. Repository setup commands run only inside the disposable checkouts. The runner leaves the source, build logs, reports and bundles in the work directory and returns a failing exit code for unsuccessful controls or healthy runs.

## What is measured

- Every healthy run is rechecked by a separate `verify-bundle` invocation. Results include the upstream commit, tested source digest, case assertions and SHA-256 of the bundle manifest.
- For every browser entry the runner substitutes a maintenance page that returns HTTP 200. The unchanged title assertion must fail with the planted title and its bundle must verify. The runner then restores the original bytes.
- Two additional experiments use `test --prove-faults`. After verifying the original upstream application, a local fixture adds one environment-controlled defect. Both launches in each pair use the same source. The FastAPI fixture drops a write. The Flask fixture changes the arithmetic result.
- The workflows exercise the browser or application code shipped at the pinned commit. Express uses a one-line listener around the upstream exported app to honor the assigned port. The math.js case runs the upstream code-editor example and its locked math.js dependency. Four older demos need a CDN copy of jQuery to function offline. Their fixtures pin the original asset by SHA-256 and point the disposable HTML at a local copy. All setup is recorded in [cases.json](cases.json).
- Nine library or game-engine cases include a small integration page alongside the unchanged upstream starter page. These fixtures call the checked-out implementation and observe its resulting DOM, browser storage or canvas pixels. [Integration pages](fixtures).
- These results apply to the selected workflows. The starter flow covers initial navigation and title. The separate named workflow states the functional boundary exercised for each repository. The matrix does not measure maintainer adoption, production load, complete application behavior or hours saved.

See [the recorded results](results.md) for coverage by repository and the onboarding comparison.

## Fresh-checkout onboarding

Run the starter against the 25 browser checkouts without installing upstream dependencies, building them, choosing a page or adding a fixture:

```sh
python3 benchmarks/adoption/first_run.py --work /tmp/tracegrove-first-run --jobs 3
```

For each repository, the runner starts its timer when the pinned checkout is ready. It calls plain `init` and `test`, independently verifies the healthy bundle, substitutes a maintenance page at the detected entry, repeats `test`, and verifies the failed bundle. A control counts only when the browser received HTTP 200 and its title check observed the planted title. The timer includes both verification processes. An upstream build prerequisite appears as a blocked row and makes the command exit nonzero. Supply `--repo owner/name` to run one case or `--cli /path/to/cli/main.js` to compare package versions. Every invocation needs a fresh work directory.

On the 0.8.0 packed CLI, 20 of 25 raw checkouts passed and rejected the wrong page on the first attempt. A clean serial replay of cubic-bezier after a browser timeout brought that count to 21. The baseline passed 12 on the same machine. Among the nine newly passing repos, the median successful attempt took 20.2 seconds from checkout-ready to a verified wrong-page rejection. The four remaining checkouts needed upstream builds. Bliss, html2canvas, JSONEditor and mathjs all passed their configured workflows after building and rejected the wrong-page control.

The [0.8.0 first-run results](first-run-results.json) list the detected page, outcome, timing and evidence manifest hashes for each checkout. The [configured functional defect results](functional-results.md) exercise changes to the underlying application behavior.

The same 0.8.0 candidate also passed all four backend workflows and caught a dropped FastAPI write and an incorrect Flask calculation. All eight backend bundles were independently verified. [Backend results](backend-release-results.json).
