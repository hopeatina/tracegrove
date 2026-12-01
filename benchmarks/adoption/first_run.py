"""Time the default CLI on pinned browser repos, including a wrong-page control."""
import argparse
import concurrent.futures
import json
import sys
import time
from pathlib import Path

from run import HERE, WRONG_TITLE, checkout_source, cli, run_and_verify, write


def replay(row, options):
    work, root = checkout_source(row, options)

    # Start after checkout. Network fetch, tool installation and worker queue time are excluded.
    start = time.monotonic()

    def elapsed():
        return round(time.monotonic() - start, 3)

    init = cli(root, options.cli, "init")
    result = {"repo": row["repo"], "commit": row["commit"], "detection": init.get("detection"),
              "initReasons": init.get("reasons", [])}
    if result["detection"]:
        result["healthy"] = run_and_verify(root, options.cli)
        result["healthySeconds"] = elapsed()
    if result.get("healthy", {}).get("outcome") == "passed" and result["healthy"].get("verified"):
        detection = result["detection"]
        if detection["adapter"] == "static":
            page = (root / detection["entry"]).resolve()
            if not page.is_relative_to(root):
                raise ValueError("detected entry outside checkout")
            saved = page.read_bytes()
            try:
                page.write_text(f"<!doctype html><title>{WRONG_TITLE}</title><h1>Maintenance</h1>")
                result["control"] = run_and_verify(root, options.cli)
                result["controlSeconds"] = elapsed()
            finally:
                page.write_bytes(saved)
            result["caught"] = caught_wrong_page(result["control"])
    write(work / "result.json", result)
    return result


def caught_wrong_page(control):
    if control.get("outcome") != "assertion_failed" or not control.get("verified"):
        return False
    for case in control["cases"]:
        if case["id"] != "page":
            continue
        checks = case["checks"]
        opened = any(c["field"] == "browser.status" and c["observed"] == 200 and c["held"] for c in checks)
        failed = any(c["field"] == "browser.text" and c["observed"] == WRONG_TITLE and not c["held"] for c in checks)
        if opened and failed:
            return True
    return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", required=True, type=Path)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--cli", type=Path, default=HERE.parents[1] / "dist/cli/main.js")
    parser.add_argument("--jobs", type=int, choices=range(1, 9), default=2)
    parser.add_argument("--repo", action="append", help="limit to named browser repositories")
    options = parser.parse_args()
    options.cli = options.cli.resolve()
    options.work = options.work.resolve()
    options.cache = options.cache.resolve() if options.cache else None
    options.work.mkdir(parents=True, exist_ok=True)
    cases = [row for row in json.loads((HERE / "cases.json").read_text()) if "page" in row]
    if options.repo:
        cases = [row for row in cases if row["repo"] in options.repo]
        if {row["repo"] for row in cases} != set(options.repo):
            parser.error("unknown browser repository")
    results = []
    with concurrent.futures.ThreadPoolExecutor(options.jobs) as pool:
        futures = {pool.submit(replay, row, options): row for row in cases}
        for future in concurrent.futures.as_completed(futures):
            row = futures[future]
            try:
                result = future.result()
            except Exception as error:
                result = {"repo": row["repo"], "commit": row["commit"], "error": str(error)}
            results.append(result)
            print(row["repo"], result.get("healthy", {}).get("outcome"), result.get("caught"), result.get("error", ""), flush=True)
    write(options.work / "results.json", sorted(results, key=lambda r: r["repo"].lower()))
    return int(not all(row.get("caught") for row in results))


if __name__ == "__main__":
    sys.exit(main())
