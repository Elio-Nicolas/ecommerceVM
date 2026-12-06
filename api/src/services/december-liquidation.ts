const CAMPAIGN_START = '2026-12-01'
const CAMPAIGN_END = '2027-01-01'
export const DECEMBER_LIQUIDATION_DISCOUNT_PERCENT = 20

export function isDecemberLiquidationActive(now = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
  return parts >= CAMPAIGN_START && parts < CAMPAIGN_END
}

export function applyDecemberLiquidationPrice(priceArs: number, now = new Date()): number {
  if (!isDecemberLiquidationActive(now)) return priceArs
  return Math.round(priceArs * (100 - DECEMBER_LIQUIDATION_DISCOUNT_PERCENT) / 100)
}

export function applyDecemberLiquidation<T extends { priceArs: number; compareAtArs: number | null }>(
  product: T,
  now = new Date(),
): T {
  if (!isDecemberLiquidationActive(now)) return product
  return {
    ...product,
    priceArs: applyDecemberLiquidationPrice(product.priceArs, now),
    compareAtArs: product.priceArs,
  }
}
