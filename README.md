# Orion's Belt tonight

Can you see Orion's Belt tonight, which way should you face, and when? This site answers in one sentence for any place on Earth.

## Who made it

Designed and directed by [Sid](https://github.com/sidlopez31703-oss). The idea, the design choices, the focus on data and the final say on every stage are Sid's. Claude, an AI tool, helped write the code.

## What it does

- **Tonight** works out where the Belt is every 5 minutes, checks how dark the sky is, and compares three cloud forecasts.
- **Explore** lines up real sky survey photos and Hubble close-ups on one map.
- **Track** keeps a sighting log on your own device and shows the year ahead.
- **Data** shows how accurate the star times are and where the forecasts disagree.

## How accurate is it?

`analysis/compare.py` checks 5,475 star times (five cities, every night of 2027) against [Astropy](https://www.astropy.org/). The largest gap is under 0.4 seconds. The results are in `data/accuracy.json`.

Hills, buildings and changes in the air can shift what you really see by a minute or more. The cloud cutoffs (40% and 70%) are starting points and haven't been measured against real nights yet.

## Run it

There is nothing to build. From this folder:

    python3 -m http.server 8000     # then open http://localhost:8000
    npm test                        # needs Node 22 or later

Add `?now=2027-06-15T22:00Z` to the address to see the page at another moment.

To repeat the accuracy check:

    pip install astropy
    node analysis/export.mjs site-answers.json
    python analysis/compare.py site-answers.json data/accuracy.json

## Where things are

| File | Job |
| --- | --- |
| `js/sky.js` | Star and Sun positions, nights, seasons |
| `js/weather.js` | Cloud forecasts and city search |
| `js/verdict.js` | Turns both into one answer |
| `js/scene.js`, `js/tonight.js` | The Tonight page |
| `js/data.js`, `js/track.js`, `js/explore.js` | The other pages |

## Sources and credits

- Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0, free for non-commercial use)
- Star positions by [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT)
- Sky photos: Digitized Sky Survey, STScI/NASA, colored by CDS and served by hips2fits. Non-commercial use only
- Close-ups: NASA, ESA, CSA and STScI, credited on each photo
