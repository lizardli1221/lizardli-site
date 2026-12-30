"""Build a static map from GTFS schedules. Run from the repository root."""
import csv
import gzip
from html import escape
from urllib.parse import urlencode
import io
import json
import subprocess
import sys
import tempfile
import zipfile
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

TODAY = datetime.now(ZoneInfo('America/New_York')).date()
FEEDS = json.loads(Path('tools/feeds.json').read_text())
OUTPUT = Path('transit/DMV/network.json')


def calendar_masks(calendar, exceptions, first, days=28):
    dates = {}
    for offset in range(days):
        day = first + timedelta(days=offset)
        dates[day.strftime('%Y%m%d')] = day.strftime('%A').lower()
    active = defaultdict(set)
    for row in calendar:
        for day, weekday in dates.items():
            if row['start_date'] <= day <= row['end_date'] and row.get(weekday) == '1':
                active[day].add(row['service_id'])
    for row in exceptions:
        if row['date'] in dates:
            ids = active[row['date']]
            if row['exception_type'] == '1':
                ids.add(row['service_id'])
            else:
                ids.discard(row['service_id'])
    masks = defaultdict(int)
    for i, day in enumerate(dates):
        for sid in active[day]:
            masks[sid] |= 1 << i
    return dict(masks)


def services(calendar, exceptions, first, days=28):
    return set(calendar_masks(calendar, exceptions, first, days))


def seconds(value):
    if not value:
        return None
    h, m, s = map(int, value.split(':'))
    return 3600*h + 60*m + s


def interpolate(times):
    # Fill only gaps bounded by two published times. Use along-route distance
    # where available, otherwise space the estimates by stop sequence.
    prev = None
    for i, row in enumerate(times):
        arrive = row[5] if row[5] is not None else row[2]
        if arrive is None:
            continue
        if prev is not None and i > prev + 1:
            origin = times[prev][2]
            left, right = times[prev][7], row[7]
            for j in range(prev+1, i):
                distance = times[j][7]
                fraction = (j-prev)/(i-prev)
                if None not in (left, distance, right) and left < distance < right:
                    fraction = (distance-left)/(right-left)
                estimate = round(origin + fraction*(arrive-origin))
                times[j][2] = times[j][5] = estimate
                times[j][4] = True
        prev = i


def trip_times(times, intervals):
    # Keep departure and arrival separate. Encode estimates as -(minute+1).
    start = times[0][2]
    if start is None:
        return
    for interval in intervals or [None]:
        if interval:
            starts = range(seconds(interval['start_time']), seconds(interval['end_time']),
                           int(interval['headway_secs']))
        else:
            starts = [start]
        for origin in starts:
            values, arrivals, restrictions = [], {}, {}
            def encode_time(value, estimated):
                if value is None:
                    return None
                minute = (value + origin - start) // 60
                return -1-minute if estimated else minute
            for i, (_, _, departure, pickup, approx, arrival, drop, _) in enumerate(times):
                estimated = approx or (interval and interval.get('exact_times') != '1')
                value = encode_time(departure, estimated)
                values.append(value)
                at = encode_time(arrival, estimated)
                if at != value:
                    arrivals[i] = at
                if not pickup or not drop:
                    restrictions[i] = int(not pickup) + 2*int(not drop)
            yield values, arrivals, restrictions


def station(stops, key):
    parent = stops[key].get('parent_station')
    return parent if parent in stops else key


def rows(archive, table):
    filename = next((f for f in archive.namelist() if Path(f).name == table + '.txt'), None)
    if filename:
        with archive.open(filename) as stream:
            yield from csv.DictReader(io.TextIOWrapper(stream, encoding='utf-8-sig', newline=''))


def encode(points):
    # Google encoded polyline format, five decimal places.
    last = [0, 0]
    result = []
    for _, lat, lon in sorted(points):
        for axis, number in enumerate((lat, lon)):
            value = round(number * 100000)
            delta = value - last[axis]
            last[axis] = value
            bits = (delta << 1) ^ (delta >> 31)
            while bits >= 32:
                result.append(chr((bits & 31) + 95))
                bits >>= 5
            result.append(chr(bits + 63))
    return ''.join(result)


def build(key, archive):
    first = TODAY - timedelta(days=1)
    masks = calendar_masks(rows(archive, 'calendar'), rows(archive, 'calendar_dates'), first, 29)
    active = {sid for sid, mask in masks.items() if mask >> 1}
    intervals = defaultdict(list)
    for row in rows(archive, 'frequencies'):
        intervals[row['trip_id']].append(row)
    schedules = defaultdict(lambda: defaultdict(list))
    stops = {r['stop_id']: r for r in rows(archive, 'stops')}
    trips = {r['trip_id']: r for r in rows(archive, 'trips') if r['service_id'] in masks}
    ordered = defaultdict(list)
    for r in rows(archive, 'stop_times'):
        if r['trip_id'] in trips and r['stop_id'] in stops:
            arr = seconds(r.get('arrival_time'))
            dep = seconds(r.get('departure_time'))
            ordered[r['trip_id']].append([int(r['stop_sequence']), station(stops, r['stop_id']),
                dep if dep is not None else arr, r.get('pickup_type') != '1', r.get('timepoint') == '0',
                arr if arr is not None else dep, r.get('drop_off_type') != '1',
                float(r['shape_dist_traveled']) if r.get('shape_dist_traveled') else None])
    patterns = defaultdict(lambda: defaultdict(int))
    for tid, times in ordered.items():
        trip = trips[tid]
        times.sort()
        ids = tuple(item[1] for item in times)
        if len(ids) < 2:
            continue
        pattern = (trip.get('direction_id') or '0', trip.get('shape_id',''), ids)
        sid = trip['service_id']
        interpolate(times)
        for values, arrivals, restrictions in trip_times(times, intervals.get(tid)):
            run = [masks[sid], values, arrivals, restrictions, trip.get('trip_short_name') or '']
            schedules[trip['route_id']][pattern[0], ids].append(run)
        if sid in active:
            patterns[trip['route_id']][pattern] += 1
    del ordered, trips

    shapes = defaultdict(list)
    for r in rows(archive, 'shapes'):
        shapes[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_pt_lat']), float(r['shape_pt_lon'])))
    paths = {}
    places = {}
    routes = []
    for row in rows(archive, 'routes'):
        rid = row['route_id']
        name = row.get('route_long_name') or ''
        # Annapolis includes Go Time call-in trips alongside its fixed routes.
        if key == 'annapolis' and 'call-in' in name.lower():
            continue
        if key == 'vrt' and not name.startswith(('Circuit Rider','Purcellville')):
            continue
        variants = []
        seen = set()
        for (direction, shape, ids), count in sorted(patterns[rid].items(), key=lambda item: -item[1]):
            # Rail feeds may allocate a new shape per departure on identical tracks.
            if key == 'rail' and (direction, ids) in seen:
                continue
            seen.add((direction, ids))
            for sid in ids:
                stop = stops[sid]
                places[sid] = [stop['stop_name'].strip(), round(float(stop['stop_lat']),5), round(float(stop['stop_lon']),5)]
            if shape not in paths and len(shapes[shape]) > 1:
                paths[shape] = encode(shapes[shape])
            variants.append(dict(dir=direction, path=shape, stops=ids, trips=count))
        if variants:
            variants.sort(key=lambda v: (-len(v['stops']), -v['trips']))
            routes.append(dict(id=rid, code=row.get('route_short_name') or name, name=name,
                               color=row.get('route_color'), variants=variants))
    if not routes:
        raise ValueError('No scheduled routes within 28 days')
    table = dict(version=2, first=str(first), routes={
        route['id']: [[direction, ids, runs] for (direction, ids), runs in schedules[route['id']].items()]
        for route in routes})
    return table, dict(**FEEDS[key], date=str(TODAY), routes=routes, stops=places, paths=paths)


def write_directory(network):
    directory = OUTPUT.parent / 'routes'
    directory.mkdir(exist_ok=True)
    parts = ['''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Washington DC, Baltimore and Annapolis bus and rail routes | DMV Transit</title>
<meta name="description" content="Browse regional transit routes by agency. Open a route to see its stops, scheduled departures, fares and bicycle policy.">
<script defer src="https://cloud.umami.is/script.js" data-website-id="2ff563df-e203-46c3-ba57-ad92fd7784a5" data-exclude-hash="true" data-exclude-search="true" data-domains="lizardli.top"></script>
<link rel="icon" type="image/png" sizes="32x32" href="../favicon.png">
<link rel="icon" type="image/svg+xml" sizes="any" href="../favicon.svg">
<link rel="canonical" href="https://lizardli.top/transit/DMV/routes/">
<style>
body{max-width:900px;margin:auto;padding:2rem 5%;font:16px/1.5 system-ui;color:#16283f;background:#f6f8fc}
a{color:#195ec9;text-decoration:none}a:hover{text-decoration:underline}
nav{display:flex;flex-wrap:wrap;gap:.6rem 1rem}section{background:white;padding:1rem 1.3rem;border-radius:16px;margin:1rem 0}
h2{margin:0}section a{display:block;padding:.7rem 0;border-bottom:1px solid #ebeff6}
small{display:block;color:#546377}
</style></head><body><a href="../">← DMV Transit map</a>
<h1>Washington DC, Baltimore &amp; Annapolis transit routes</h1>
<p>Select a bus, metro, light rail or commuter train route for stops, timetables, fares and bicycle policies. Each listing shows one direction.</p><nav>''']
    for key, feed in network.items():
        parts.append(f'<a href="#{key}">{escape(feed["name"])}</a>')
    parts.append('</nav>')
    for key, feed in network.items():
        parts.append(f'<section id="{key}"><h2>{escape(feed["name"])}</h2>')
        for route in feed['routes']:
            link = urlencode({'route': key + ':' + route['id']})
            stops = route['variants'][0]['stops']
            start, end = (escape(feed['stops'][i][0]) for i in (stops[0], stops[-1]))
            label = ' · '.join(dict.fromkeys(filter(None, (route['code'], route['name']))))
            parts.append(f'<a href="../#{link}">{escape(label)}<small>{start} → {end}</small></a>')
        parts.append('</section>')
    parts.append('</body></html>')
    (directory / 'index.html').write_text('\n'.join(parts) + '\n')



def main():
    network = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    folder = OUTPUT.parent / 'times'
    folder.mkdir(exist_ok=True)
    failures = []
    with tempfile.TemporaryDirectory() as temp:
        for key, feed in FEEDS.items():
            try:
                if len(sys.argv) > 1:
                    source = Path(sys.argv[1]) / (key + '.zip')
                else:
                    source = Path(temp) / (key + '.zip')
                    subprocess.run(['curl','-fsSL','--retry','2','--max-time','100',feed['url'],'-o',source], check=True)
                with zipfile.ZipFile(source) as archive:
                    table, data = build(key, archive)
                if key in network and len(data['routes']) < len(network[key]['routes']) * 0.7:
                    raise ValueError('Unexpected route loss')
                packed = gzip.compress(json.dumps(table, separators=(',', ':')).encode(), compresslevel=6, mtime=0)
                (folder / (key + '.bin')).write_bytes(packed)
                network[key] = data
                print(key, len(data['routes']), len(data['stops']), len(data['paths']), flush=True)
            except Exception as error:
                if key not in network:
                    raise
                network[key]['stale'] = True
                failures.append(key)
                print(f'::warning::{key} retaining previous snapshot: {error}')
    output = OUTPUT.with_suffix('.tmp')
    output.write_text(json.dumps(network, ensure_ascii=False, separators=(',',':')))
    output.replace(OUTPUT)
    write_directory(network)
    if failures:
        print('Check retained feeds:', ', '.join(failures))


if __name__ == '__main__':
    main()
