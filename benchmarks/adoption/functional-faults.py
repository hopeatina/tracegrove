"""Measure configured browser flows on a pinned healthy checkout and a single local product defect."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import sys
from time import monotonic

from run import HERE, prepare, run_and_verify, write


def change(checkout, edit):
    paths = list(checkout.glob(edit["path"]))
    if len(paths) != 1:
        raise ValueError(f'Expected one file matching {edit["path"]}')
    path = paths[0]
    original = path.read_bytes()
    before = edit["before"].encode()
    if original.count(before) != 1:
        raise ValueError(f'Expected unique match in {edit["path"]}')
    path.write_bytes(original.replace(before, edit["after"].encode()))
    return path, original


def measure(row, fault, options):
    start = monotonic()
    work, checkout, root, _ = prepare(row, options)
    for edit in fault.get("setup", []):
        change(checkout, edit)
    if "sources" in fault:
        path = root / "tracegrove.config.yaml"
        config = json.loads(path.read_text())
        config["app"].setdefault("sources", []).extend(fault["sources"])
        write(path, config)
    path = root / "tracegrove/workflow.flow.yaml"
    flow = json.loads(path.read_text())
    if "readback" in fault:
        flow["steps"][-1] = fault["readback"]
    flow["steps"].extend(fault.get("append", []))
    write(path, flow)
    healthy = run_and_verify(root, options.cli, "--grep", "workflow")
    expected = flow["steps"][-1]["expect"]["text"]
    result = {"repo": row["repo"], "commit": row["commit"], "defect": fault["defect"], "expected": expected, "healthy": healthy, "caught": False}
    if healthy.get("verified") and healthy["outcome"] == "passed":
        source, original = change(checkout, fault["change"])
        try:
            broken = run_and_verify(root, options.cli, "--grep", "workflow")
        finally:
            source.write_bytes(original)
        result["broken"] = broken
        result["caught"] = bool(broken.get("verified") and broken["outcome"] == "assertion_failed" and healthy["source"] != broken["source"] and any(
            not c["held"] and c["field"] == "browser.text" and c["expected"] == expected and c["observed"] == fault["observed"]
            for case in broken["cases"] if case["id"] == "workflow" for c in case["checks"]))
    result["secondsIncludingVerification"] = round(monotonic() - start, 3)
    write(work / "functional-result.json", result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", type=Path, required=True)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--cli", type=Path, default=HERE.parents[1] / "dist/cli/main.js")
    parser.add_argument("--jobs", type=int, choices=range(1, 5), default=2)
    parser.add_argument("--repo", action="append")
    options = parser.parse_args()
    options.work = options.work.resolve()
    options.work.mkdir(exist_ok=True, parents=True)
    options.cli = options.cli.resolve()
    if options.cache:
        options.cache = options.cache.resolve()
    rows = {row["repo"]: row for row in json.loads((HERE / "cases.json").read_text())}
    faults = json.loads((HERE / "functional-faults.json").read_text())
    if options.repo:
        faults = [fault for fault in faults if fault["repo"] in options.repo]
        if {fault["repo"] for fault in faults} != set(options.repo):
            parser.error("Unknown repository")
    def run(fault):
        row = rows[fault["repo"]]
        try:
            result = measure(row, fault, options)
        except Exception as error:
            result = {"repo": row["repo"], "error": str(error), "caught": False}
        print(row["repo"], result["caught"], result.get("error", ""), flush=True)
        return result
    with ThreadPoolExecutor(options.jobs) as pool:
        results = list(pool.map(run, faults))
    write(options.work / "functional-results.json", results)
    return int(not all(r["caught"] for r in results))


if __name__ == "__main__":
    sys.exit(main())
