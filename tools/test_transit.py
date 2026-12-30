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
