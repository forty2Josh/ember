# Ember

A pixel-art pellet stove you can mess with, and a way to compare thermostat settings before wiring a real one.

Open `index.html` in a browser. No install or build step.

- Change the temperature swing, minimum run and rest times, burn rate and weather. The numbers under the chart are averages over a simulated week.
- **Cut the power** shows what a smart plug would do to a burning stove.
- The cat likes to be warm, but not too warm.

```
npm test                    # model and fire tests
npm run sweep               # compare swings and run times
npm run sweep -- 10 high    # at 10°F outside, on High
```

## What is real and what is guessed

From the Quadra-Fire Castile insert manuals: every fire starts on High for about 4 minutes, the exhaust blower runs about 18 minutes at shutdown, and after an outage the stove runs a shutdown cycle before relighting. Losing power while burning stops it at once and can let smoke into the house. The manual gives the 18 minutes for first plugging it in; using it for every shutdown is an assumption.

Guessed: heat output (12,000 / 20,000 / 30,000 BTU/h), 5 minutes to light, 6,400 BTU delivered per pound, and the room's heat loss and storage. Edit them at the top of `src/model.js`. Compare settings with each other; don't treat the numbers as forecasts.

## Layout

- `src/model.js`: room, stove and thermostat
- `src/fire.js`: the flames
- `src/scene.js`: the drawing
- `src/app.js`: controls and chart
- `bin/sweep.js`: settings table for the terminal

## License

Copyright (C) 2026 forty2Josh. This program is free software: you can redistribute it and/or modify it under the terms of the
[GNU General Public License](LICENSE) as published by the Free Software Foundation, either version 3
of the License, or (at your option) any later version. It comes with no warranty.
