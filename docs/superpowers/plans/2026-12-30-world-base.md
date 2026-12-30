# Worldwide basemap for DMV Transit

Keep the route dataset and existing map controls. Let Leaflet request visible OpenFreeMap tiles from zoom 2 to 19, with the current local overview as a regional fallback.

- Reproduce the missing overview away from DMV and the zoom floor in a browser.
- Test tile addressing and cache reuse with `node --test tools/base.test.cjs`.
- Update transit/DMV/base.js and app.js for on-demand rendering, place labels, request reuse and fallback. Refresh asset versions in index.html.
- Check low zoom, cities outside the old boundary, streets, shared URLs, route details and offline fallback. Run `python -m unittest discover tools` before deploying.
