"""Download free historical results + odds + shots from football-data.co.uk."""
import os
import sys
import urllib.request

LEAGUES = ["E0", "E1", "SP1", "D1", "I1", "F1"]
SEASONS = ["1718", "1819", "1920", "2021", "2122", "2223", "2324", "2425", "2526", "2627"]


def main(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    jobs = [(f"https://www.football-data.co.uk/mmz4281/{s}/{l}.csv", f"{l}_{s}.csv")
            for s in SEASONS for l in LEAGUES]
    jobs.append(("https://www.football-data.co.uk/new/BRA.csv", "BRA.csv"))
    for url, name in jobs:
        path = os.path.join(out_dir, name)
        try:
            urllib.request.urlretrieve(url, path)
            print("ok  ", name)
        except Exception as exc:  # season not published yet, etc.
            print("skip", name, exc)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "data_raw"))
