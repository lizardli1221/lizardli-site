"""Build a static map from GTFS schedules. Run from the repository root."""
import csv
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


def services(calendar, exceptions, first, days=28):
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
    return set().union(*active.values())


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
    active = services(rows(archive, 'calendar'), rows(archive, 'calendar_dates'), TODAY)
    stops = {r['stop_id']: r for r in rows(archive, 'stops')}
    trips = {r['trip_id']: r for r in rows(archive, 'trips') if r['service_id'] in active}
    ordered = defaultdict(list)
    for r in rows(archive, 'stop_times'):
        if r['trip_id'] in trips and r['stop_id'] in stops:
            ordered[r['trip_id']].append((int(r['stop_sequence']), station(stops, r['stop_id'])))
    patterns = defaultdict(lambda: defaultdict(int))
    for tid, times in ordered.items():
        trip = trips[tid]
        ids = tuple(s for _, s in sorted(times))
        if len(ids) < 2:
            continue
        pattern = (trip.get('direction_id') or '0', trip.get('shape_id',''), ids)
        patterns[trip['route_id']][pattern] += 1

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
    return dict(**FEEDS[key], date=str(TODAY), routes=routes, stops=places, paths=paths)


def main():
    network = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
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
                    data = build(key, archive)
                if key in network and len(data['routes']) < len(network[key]['routes']) * 0.7:
                    raise ValueError('Unexpected route loss')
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
    if failures:
        print('Check retained feeds:', ', '.join(failures))


if __name__ == '__main__':
    main()
