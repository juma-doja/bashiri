"""
Load a production JSON with the REAL backend loader (backend/predictions/ml/poisson_model.py)
without touching the backend file, and run a few predictions.

usage: python check_backend_compat.py <BASHIRI_PRODUCTION_MODEL.json>
"""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BACKEND_MODEL = os.path.join(HERE, "..", "backend", "predictions", "ml", "poisson_model.py")

spec = importlib.util.spec_from_file_location("bashiri_backend_poisson", BACKEND_MODEL)
pm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pm)
pm.MODEL_DATA_PATH = sys.argv[1]

pm.reload_models()
print("leagues:", pm.get_available_leagues())
h = pm.model_health_check()
print("health :", h["status"], "| leagues:", h["league_count"], "| schema:", h["schema_version"])
for league, home, away in [("Serie A", "SSC Napoli", "Como 1907"),
                           ("EPL", "Arsenal FC", "Chelsea FC"),
                           ("LaLiga", "Elche CF", "FC Barcelona")]:
    r = pm.predict_fixture(league, home, away)
    m = r.get("markets", r)
    x = m.get("1x2") or m.get("match_result") or {}
    print(f"{home} vs {away}: keys={sorted(r)[:8]} 1x2={x} cold_start={r.get('cold_start')}")
print("✅ BACKEND ACCEPTS THIS JSON")
