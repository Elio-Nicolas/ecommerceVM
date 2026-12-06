import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyDecemberLiquidation,
  applyDecemberLiquidationPrice,
  isDecemberLiquidationActive,
} from '../src/services/december-liquidation'

test('la liquidación comienza a medianoche de Argentina el 1 de diciembre', () => {
  assert.equal(isDecemberLiquidationActive(new Date('2026-12-01T03:00:00.000Z')), true)
  assert.equal(isDecemberLiquidationActive(new Date('2026-12-01T02:59:59.000Z')), false)
})

test('la liquidación termina al comenzar el 1 de enero en Argentina', () => {
  assert.equal(isDecemberLiquidationActive(new Date('2027-01-01T02:59:59.000Z')), true)
  assert.equal(isDecemberLiquidationActive(new Date('2027-01-01T03:00:00.000Z')), false)
})

test('calcula el 20% sin modificar el precio base fuera de diciembre', () => {
  assert.equal(applyDecemberLiquidationPrice(36500, new Date('2026-12-06T15:00:00.000Z')), 29200)
  assert.equal(applyDecemberLiquidationPrice(1001, new Date('2026-12-06T15:00:00.000Z')), 801)
  assert.equal(applyDecemberLiquidationPrice(36500, new Date('2027-01-01T03:00:00.000Z')), 36500)
})

test('publica el precio anterior junto al precio promocional', () => {
  const product = { priceArs: 36500, compareAtArs: null, name: 'Producto' }
  assert.deepEqual(
    applyDecemberLiquidation(product, new Date('2026-12-06T15:00:00.000Z')),
    { priceArs: 29200, compareAtArs: 36500, name: 'Producto' },
  )
})
