import difflib as _difflib
import unicodedata as _unicodedata


def resolve_team_name(name, competition):
    """Map a typed team name (e.g. 'Napoli') to the exact trained name
    (e.g. 'SSC Napoli'). Refuses silently falling back to league average."""
    if competition not in league_models:
        raise KeyError(f"Ligi '{competition}' haipo. Zilizopo: {sorted(league_models)}")
    known = sorted(league_models[competition]._bashiri_state["teams"])
    if name in known:
        return name

    def norm(s):
        s = _unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
        return " ".join("".join(ch if ch.isalnum() else " " for ch in s).split())

    target = norm(name)
    contains = [t for t in known if target and (target in norm(t).split() or target in norm(t))]
    if len(contains) == 1:
        return contains[0]
    close = _difflib.get_close_matches(target, [norm(t) for t in known], n=3, cutoff=0.75)
    matches = [t for t in known if norm(t) in close]
    if len(matches) == 1:
        return matches[0]
    raise KeyError(
        f"Timu '{name}' haijatambulika kwa uhakika kwenye {competition}. "
        f"Mapendekezo: {contains or matches or known[:10]}"
    )
