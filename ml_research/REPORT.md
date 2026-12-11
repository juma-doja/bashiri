# BASHIRI — Backtest dhidi ya soko (football-data.co.uk)

Data: mechi 25,776 (EPL, Championship, LaLiga, Bundesliga, Serie A, Ligue 1, Brasileirão), 2017–Des 2026.
Validation (kuchagua parameters): Jul 2019 – Jun 2022. **Test (haikuguswa): Jul 2022 – Des 2026, mechi 11,947.**
Bei ya kubet = odds za mapema (wastani wa soko). Benchmark = closing odds (Pinnacle, au wastani pale Pinnacle haipo).

## Usahihi (test window)

| Kipimo | Model (iliyoboreshwa) | Goals-only (kama ya sasa) | Soko la mapema | Soko la closing |
|---|---|---|---|---|
| 1X2 log loss | 1.0045 | 1.0053 | 0.9857 | **0.9836** |
| 1X2 accuracy | 50.9% | 50.8% | — | **52.6%** |
| O/U 2.5 log loss | 0.6791 | 0.6827 | 0.6730 | **0.6703** |
| BTTS log loss | 0.6874 (base 0.6903) | 0.6892 | — | — |

Kila ligi: soko liko mbele ya model kwenye 1X2 na O/U.
Maboresho (shots on target, Dixon-Coles, newcomer prior, tuning): yanasaidia kidogo (O/U na BTTS sasa zina skill ndogo), lakini hayafikii soko.

## ROI (flat stake, bet kila edge > X kwa model peke yake)

| Soko | Edge > 5%: bets | ROI | 95% CI | CLV wastani |
|---|---|---|---|---|
| 1X2 | 6,804 | −11.9% | −15.7% … −7.9% | −6.6% |
| O/U 2.5 | 2,900 | −6.9% | −10.7% … −2.9% | −5.5% |
| Zote | 9,704 | −10.4% | −13.5% … −7.4% | −6.3% |

Kila threshold (0–12%) inapoteza. CLV ni hasi: "value" inayoonekana ni makosa ya model, si edge.
Kuchanganya model na soko (log pooling) — uzito bora kwenye validation = **0** → model haiongezi taarifa juu ya odds.

## Hitimisho
1. Kwa data ya bure (score + shots), model hii **haiwezi kushinda soko**. Kubet kwa model hii = kupoteza ~10% ya stake.
2. Utabiri sahihi zaidi tulionao ni **odds za soko zenyewe (de-vigged)** — 52.6% accuracy vs 50.3% ya notebook.
3. Ili kupata edge halisi kunahitajika taarifa ambayo soko halijaweka kwenye bei (lineups/majeruhi mapema, xG ya kweli, bookies wa ndani wenye lines zinazochelewa) — na lazima ithibitishwe kwa CLV kabla ya kuweka pesa.

## Kuendesha upya
```
python download_data.py
python run_tuning.py     # validation tu
python run_backtest.py   # test window, mara moja
```
Matokeo kamili: `results/` (test_summary.json, test_roi.csv, bets_*.csv, test_predictions.csv).
