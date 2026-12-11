"""
Execute a BASHIRI notebook cell-by-cell outside Colab, the way Colab would,
with the archive redirected to a test folder. Stops on the first error.

usage: python run_notebook_local.py <notebook.ipynb> <archive_dir>
"""
import json
import os
import sys
import time
import traceback

nb_path, archive_dir = sys.argv[1], sys.argv[2]
os.environ.setdefault("MPLBACKEND", "Agg")
nb = json.load(open(nb_path, encoding="utf-8"))
ns = {"__name__": "__main__", "display": print}
LOCAL_ARCHIVE_LINE = 'archive_base = os.path.join(os.path.expanduser("~"), "bashiri_ml")'

for i, c in enumerate(nb["cells"]):
    if c["cell_type"] != "code":
        continue
    code = "".join(c["source"])
    if not code.strip():
        continue
    if "subprocess.check_call([sys.executable, \"-m\", \"pip\"" in code:
        print(f"===== cell {i}: SKIP pip install (packages pre-installed)", flush=True)
        continue
    if LOCAL_ARCHIVE_LINE in code:
        code = code.replace(LOCAL_ARCHIVE_LINE, f"archive_base = {archive_dir!r}")
    first = next((l for l in code.splitlines() if l.startswith("# CELL") or l.startswith("# ") and l[2:3].isupper()), "")
    print(f"\n===== cell {i}: {first[:70]}", flush=True)
    t = time.time()
    try:
        exec(compile(code, f"<cell {i}>", "exec"), ns)
    except SystemExit:
        raise
    except BaseException:
        traceback.print_exc()
        print(f"\n❌ FAILED at cell {i}", flush=True)
        sys.exit(1)
    print(f"----- cell {i} ok ({time.time() - t:.0f}s)", flush=True)

print("\n✅ ALL CELLS PASSED", flush=True)
