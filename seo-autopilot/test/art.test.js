'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { bestimme, tagBerlin, wochenbeginn } = require('../lib/art');

const lauf = (at, kind) => ({ at, kind });
// Dezember 2026: der 1. ist ein Dienstag, Montage sind 30.11., 7.12., 14.12.
const NOV = [lauf('2026-11-02T10:00:00Z', 'monthly'), lauf('2026-11-23T14:00:00Z', 'weekly'), lauf('2026-11-29T13:40:00Z', 'daily')];

test('Kalendertag und Wochenbeginn in deutscher Zeit', () => {
  assert.strictEqual(tagBerlin('2026-12-01T22:58:00Z'), '2026-12-01'); // 23:58 Uhr
  assert.strictEqual(tagBerlin('2026-12-01T23:30:00Z'), '2026-12-02'); // 00:30 Uhr am Folgetag
  assert.strictEqual(tagBerlin('2026-06-30T22:30:00Z'), '2026-07-01'); // Sommerzeit
  assert.strictEqual(wochenbeginn(new Date('2026-12-02T10:00:00Z')), '2026-11-30');
  assert.strictEqual(wochenbeginn(new Date('2026-12-07T10:00:00Z')), '2026-12-07');
  assert.strictEqual(wochenbeginn(new Date('2026-12-06T23:30:00Z')), '2026-12-07'); // Sonntag 00:30 → schon Montag
});

test('Regelfall: montags Wochenlauf, am 1. Monatslauf, sonst Tageslauf', () => {
  assert.strictEqual(bestimme(NOV, new Date('2026-11-30T15:58:00Z')), 'weekly');
  const nachMontag = [...NOV, lauf('2026-11-30T15:58:00Z', 'weekly')];
  assert.strictEqual(bestimme(nachMontag, new Date('2026-12-01T13:00:00Z')), 'monthly');
  const nachErstem = [...nachMontag, lauf('2026-12-01T13:00:00Z', 'monthly')];
  assert.strictEqual(bestimme(nachErstem, new Date('2026-12-02T13:00:00Z')), 'daily');
  assert.strictEqual(bestimme(nachErstem, new Date('2026-12-06T13:00:00Z')), 'daily');
  assert.strictEqual(bestimme(nachErstem, new Date('2026-12-07T13:00:00Z')), 'weekly');
});

test('Verspätung über Mitternacht: der Bericht wird nachgeholt statt übersprungen', () => {
  const nachMontag = [...NOV, lauf('2026-11-30T15:58:00Z', 'weekly')];
  // Lauf vom 1. startet erst am 2. um 00:30 Uhr deutscher Zeit
  assert.strictEqual(bestimme(nachMontag, new Date('2026-12-01T23:30:00Z')), 'monthly');
  // Montagslauf (7.12.) startet erst am Dienstag
  const dez = [...nachMontag, lauf('2026-12-01T23:30:00Z', 'monthly'), lauf('2026-12-06T14:00:00Z', 'daily')];
  assert.strictEqual(bestimme(dez, new Date('2026-12-08T00:10:00Z')), 'weekly');
  // und danach nicht noch einmal
  assert.strictEqual(bestimme([...dez, lauf('2026-12-08T00:10:00Z', 'weekly')], new Date('2026-12-08T13:00:00Z')), 'daily');
  // ein ausgefallener Tag ändert nichts: am Mittwoch wird der Wochenlauf immer noch nachgeholt
  assert.strictEqual(bestimme(dez, new Date('2026-12-09T13:00:00Z')), 'weekly');
});

test('Der Monatslauf zählt in seiner Woche auch als Wochenlauf', () => {
  // 1. Februar 2027 ist ein Montag
  const jan = [lauf('2027-01-01T10:00:00Z', 'monthly'), lauf('2027-01-25T10:00:00Z', 'weekly')];
  assert.strictEqual(bestimme(jan, new Date('2027-02-01T10:00:00Z')), 'monthly');
  assert.strictEqual(bestimme([...jan, lauf('2027-02-01T10:00:00Z', 'monthly')], new Date('2027-02-02T10:00:00Z')), 'daily');
});

test('Ohne Verlauf gilt die Kalenderregel – kein überzähliger Monatsbericht', () => {
  assert.strictEqual(bestimme([], new Date('2026-12-01T10:00:00Z')), 'monthly');
  assert.strictEqual(bestimme([], new Date('2026-12-07T10:00:00Z')), 'weekly');
  assert.strictEqual(bestimme([], new Date('2026-12-09T10:00:00Z')), 'daily');
  assert.strictEqual(bestimme(null, new Date('2026-12-09T10:00:00Z')), 'daily');
  assert.strictEqual(bestimme([{ at: 'kaputt', kind: 'weekly' }, {}], new Date('2026-12-09T10:00:00Z')), 'daily');
});
