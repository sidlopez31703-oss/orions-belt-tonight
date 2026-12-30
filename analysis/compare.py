"""Check the site's star times against Astropy, a separate astronomy library.

    node analysis/export.mjs site-answers.json
    python analysis/compare.py site-answers.json data/accuracy.json

For each city and night it asks Astropy two questions:
  * at the moment the site says the Belt rises, peaks or sets, how far off is that?
  * at one scattered time, how far apart are the two answers for height in the sky?
"""
import json, sys, warnings
import numpy as np
import astropy, astropy.units as u
from astropy.coordinates import SkyCoord, EarthLocation, AltAz, HADec, get_sun
from astropy.time import Time
from astropy.utils import iers

warnings.filterwarnings("ignore")
iers.conf.auto_download = False            # use the Earth-rotation table that ships with Astropy
iers.conf.auto_max_age = None
iers.conf.iers_degraded_accuracy = "warn"

ALNILAM = SkyCoord("05h36m12.8135s", "-01d12m06.909s", frame="icrs")
HORIZON = -34 / 60                         # both sides count a star as risen when the air lifts it into view
STEP = 60                                  # seconds either side of the site's answer


def times(ms):
    return Time(np.asarray(ms, float) / 1000, format="unix", scale="utc")


def height(ms, where):
    return ALNILAM.transform_to(AltAz(obstime=times(ms), location=where)).alt.deg


def crossing_error(ms, where):
    """Seconds between the site's rise or set and Astropy's."""
    ms = np.asarray(ms, float)
    a, b = height(ms - STEP * 1000, where), height(ms + STEP * 1000, where)
    astropy_at = (HORIZON - a) / (b - a) * 2 * STEP - STEP
    return -astropy_at


def peak_error(ms, where):
    ha = ALNILAM.transform_to(HADec(obstime=times(ms), location=where)).ha.wrap_at(180 * u.deg)
    return ha.hourangle * 3600 / 1.00273791


rows, out = json.load(open(sys.argv[1])), {"cities": []}
every, high, dark = [], [], []
for city in dict.fromkeys(r[0] for r in rows):
    mine = [r for r in rows if r[0] == city]
    where = EarthLocation(lat=mine[0][1] * u.deg, lon=mine[0][2] * u.deg, height=0 * u.m)
    rise, peak, set_ = (np.array([r[i] for r in mine], float) for i in (4, 5, 6))
    errors = {"rise": crossing_error(rise, where), "highest": peak_error(peak, where), "set": crossing_error(set_, where)}

    t = times([r[7] for r in mine])
    air = AltAz(obstime=t, location=where, pressure=1013 * u.hPa, temperature=10 * u.deg_C, obswl=0.55 * u.micron)
    up = np.array([r[8] for r in mine]) > 5
    gap = (np.array([r[8] for r in mine]) - ALNILAM.transform_to(air).alt.deg)[up]
    sun = np.array([r[10] for r in mine]) - get_sun(t).transform_to(AltAz(obstime=t, location=where)).alt.deg

    all_s = np.concatenate(list(errors.values()))
    every.append(all_s); high.append(gap); dark.append(sun)
    out["cities"].append({
        "city": city, "nights": len(mine),
        **{k: {"typical": round(float(np.median(np.abs(v))), 2), "worst": round(float(np.max(np.abs(v))), 2)} for k, v in errors.items()},
    })

s = np.abs(np.concatenate(every))
edges = np.arange(0, np.ceil(s.max() * 4) / 4 + .25, .25)
out |= {
    "times_checked": int(s.size),
    "typical_seconds": round(float(np.median(s)), 2),
    "worst_seconds": round(float(s.max()), 2),
    "worst_height_degrees": round(float(np.abs(np.concatenate(high)).max()), 4),
    "heights_checked": int(np.concatenate(high).size),
    "worst_sun_degrees": round(float(np.abs(np.concatenate(dark)).max()), 4),
    "histogram": [{"from": float(a), "to": float(b), "count": int(((s >= a) & (s < b)).sum())} for a, b in zip(edges[:-1], edges[1:])],
    "year": 2027, "checked_with": f"Astropy {astropy.__version__}",
}
json.dump(out, open(sys.argv[2], "w"), indent=1)
print(json.dumps(out)[:1800])
