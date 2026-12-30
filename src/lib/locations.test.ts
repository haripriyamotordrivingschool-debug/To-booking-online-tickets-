import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEATER_RADIUS_METERS,
  POPULAR_CITIES,
  THEATER_RADIUS_OPTIONS,
  filterTheatersByQuery,
} from './locations';
import type { TheaterPlace } from './types';

const SAMPLE_THEATERS: TheaterPlace[] = [
  {
    id: 't1',
    name: 'Theater Alpha',
    address: 'MG Road, Central',
    location: { lat: 0, lng: 0 },
    rating: 4.5,
    googleMapsUri: null,
    distanceKm: 1.2,
  },
  {
    id: 't2',
    name: 'Cinema Beta',
    address: 'Jubilee Hills, West',
    location: { lat: 0, lng: 0 },
    rating: 4.2,
    googleMapsUri: null,
    distanceKm: 4.8,
  },
];

test('provides popular city labels and valid radius options', () => {
  assert.ok(POPULAR_CITIES.includes('Hyderabad'));
  assert.ok(POPULAR_CITIES.includes('Vijayawada'));
  assert.ok(POPULAR_CITIES.includes('Visakhapatnam'));
  assert.equal(DEFAULT_THEATER_RADIUS_METERS, 30000);
  assert.deepEqual(
    THEATER_RADIUS_OPTIONS.map((r) => r.meters),
    [15000, 30000, 50000],
  );
});

test('filters theaters by name or address case-insensitively', () => {
  assert.equal(filterTheatersByQuery(SAMPLE_THEATERS, '').length, 2);
  assert.equal(filterTheatersByQuery(SAMPLE_THEATERS, 'alpha')[0]?.id, 't1');
  assert.equal(filterTheatersByQuery(SAMPLE_THEATERS, 'jubilee')[0]?.id, 't2');
  assert.equal(filterTheatersByQuery(SAMPLE_THEATERS, 'nonexistent').length, 0);
});
