import unittest
from datetime import date
from transit import services, station

class ImportTests(unittest.TestCase):
    def test_exception_and_weekday(self):
        row = dict(service_id='weekday', start_date='20260101', end_date='20261231', tuesday='1')
        extra = [dict(service_id=s, date='20261229', exception_type=t)
                 for s,t in [('weekday','2'), ('special','1')]]
        self.assertEqual(services([row], extra, date(2026,12,29), 1), {'special'})

    def test_platform_uses_parent(self):
        stops = {'1':dict(parent_station='central'), 'central':dict(stop_name='Central')}
        self.assertEqual(station(stops, '1'), 'central')
        self.assertEqual(station(stops, 'central'), 'central')

class DepartureTests(unittest.TestCase):
    def test_service_days(self):
        from transit import calendar_masks
        special = [dict(service_id='A', date=d, exception_type='1')
                   for d in ['20261231', '20270102']]
        self.assertEqual(calendar_masks([], special, date(2026,12,31), 3), {'A': 5})

    def test_night_and_no_pickup(self):
        from transit import seconds, trip_times
        times = [[1, 'A', seconds('24:25:00'), True, False, 87840, False, None],
                 [2, 'B', seconds('25:10:00'), False, False, 90540, True, None]]
        self.assertEqual(list(trip_times(times, [])), [([1465,1510], {0:1464,1:1509}, {0:2,1:1})])

    def test_frequency(self):
        from transit import trip_times
        times = [[1, 'A', 0, True, False, 0, True, None], [2, 'B', 60, True, True, 60, True, None]]
        intervals = [dict(start_time='06:00:00', end_time='06:20:00', headway_secs='600')]
        self.assertEqual([r[0] for r in trip_times(times, intervals)], [[-361,-362],[-371,-372]])
        intervals[0]['exact_times'] = '1'
        self.assertEqual([r[0] for r in trip_times(times, intervals)], [[360,-362],[370,-372]])

    def test_intermediate_only(self):
        from transit import interpolate
        rows = [[i, str(i), t, True, False, t, True, d]
                for i,(t,d) in enumerate([(60,0),(None,25),(300,100),(None,105)])]
        interpolate(rows)
        self.assertEqual(rows[1][5], 120)
        self.assertTrue(rows[1][4])
        self.assertIsNone(rows[-1][5])
