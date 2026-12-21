import { z } from 'zod'
import { products } from '@/src/data/products'
import { cartItemKey } from '@/src/lib/cart-item'
import { GERMAN_VAT_RATE, getDiscountedPrice, getGermanGrossPrice } from '@/src/lib/pricing'

// EU standard rates: https://europa.eu/youreurope/business/finance-and-tax/vat/vat-rules-rates/index_en.htm
// Supported exports use 0% German VAT; local import taxes remain the customer's responsibility.
// Monaco is treated as France for VAT: https://taxation-customs.ec.europa.eu/taxation/vat/vat-directive/how-does-vat-work/territorial-scope_en
// Reviewed 2026-10-26. Unlisted destinations and special VAT territories require an individual quote.
export const VAT_RATES = {
	AT: 20, BE: 21, BG: 20, CY: 19, CZ: 21, DE: GERMAN_VAT_RATE, DK: 25, EE: 24, GR: 24,
	ES: 21, FI: 25.5, FR: 20, HR: 25, HU: 27, IE: 23, IT: 22, LT: 21, LU: 17,
	LV: 21, MT: 18, NL: 21, PL: 23, PT: 23, RO: 21, SE: 25, SI: 22, SK: 23,
	CH: 0, AL: 0, AD: 0, BA: 0, ME: 0, IS: 0, XK: 0, LI: 0,
	MK: 0, MD: 0, MC: 20, NO: 0, SM: 0, RS: 0, TR: 0, UA: 0, VA: 0, AE: 0, QA: 0,
	SA: 0, KW: 0, BH: 0, OM: 0, CA: 0, AU: 0, NZ: 0, JP: 0, KR: 0, SG: 0,
} as const

export const EXPORT_COUNTRIES = Object.keys(VAT_RATES).filter(country => VAT_RATES[country as keyof typeof VAT_RATES] === 0)

const REST_OF_EUROPE = ['AL', 'AD', 'BA', 'ME', 'IS', 'XK', 'LI', 'MK', 'MD', 'NO', 'SM', 'RS', 'TR', 'UA', 'VA']
const ASIA_AND_GULF = ['AE', 'QA', 'SA', 'KW', 'BH', 'OM', 'JP', 'KR', 'SG']
export const MAX_SHIPPING_WEIGHT_GRAMS = 30000
export const MINIMUM_ORDER_CENTS = 1000

export function getMinimumOrderShortfall(productsGrossCents: number) {
	return Math.max(0, MINIMUM_ORDER_CENTS - productsGrossCents)
}
const SHIPPING_WEIGHT_LIMITS = [2000, 5000, 10000, 20000, MAX_SHIPPING_WEIGHT_GRAMS]
// DHL Filialpreise and country zones checked 2026-12-21: Paeckchen M up to 2 kg, Paket above.
// https://www.dhl.de/de/privatkunden/pakete-versenden/weltweit-versenden/preise-international.html
const SHIPPING_RATES = {
	germany: [519, 769, 1049, 1899, 2399],
	eu: [1199, 2049, 2549, 3149, 4849],
	switzerland: [1699, 2999, 3799, 5199, 6599],
	restOfEurope: [1999, 3299, 4099, 5599, 7099],
	asiaAndGulf: [2299, 4899, 6499, 10399, 14499],
	northAmerica: [2399, 5099, 8099, 14599, 21099],
	oceania: [2499, 5899, 9999, 17999, 26699],
}

export function isExportCountry(country: string) {
	return EXPORT_COUNTRIES.includes(country)
}

export const deliverySchema = z.object({
	country: z.string().regex(/^(?:[A-Z]{2}|OTHER)$/),
	isBusiness: z.boolean(),
	vatId: z.string().trim().max(30).transform(value => value.replace(/[\s.-]/g, '').toUpperCase()),
})

export const cartSchema = z.strictObject({
	items: z.array(z.strictObject({
		id: z.number().int().nonnegative(),
		variantId: z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
		quantity: z.number().int().positive().max(10000),
	})).min(1).max(products.reduce((count, product) => count + (product.variants?.length || 1), 0))
		.refine(items => new Set(items.map(cartItemKey)).size === items.length),
})

export const quoteSchema = z.strictObject({
	delivery: deliverySchema.strict(),
	cart: cartSchema,
})

export type Delivery = z.infer<typeof deliverySchema>
export type Cart = z.infer<typeof cartSchema>
export type Quote = {
	totalWeightGrams: number
	subtotalCents: number
	discountCents: number
	productVatCents: number
	shippingCents: number
	shippingVatCents: number
	vatCents: number
	vatRate: number
	totalCents: number
}

export class CheckoutError extends Error {
	constructor(public code: string, public status = 422) {
		super(code)
	}
}

export function calculateQuote(cart: Cart, country: string, vatExempt = false): Quote {
	if (country === 'GB') throw new CheckoutError('UK_MANUAL_QUOTE')
	// DHL retail postage does not currently accept commercial goods to the US without a business contract.
	if (country === 'US') throw new CheckoutError('US_MANUAL_QUOTE')
	if (!Object.hasOwn(VAT_RATES, country)) throw new CheckoutError('MANUAL_QUOTE')
	const validated = cartSchema.safeParse(cart)
	if (!validated.success) throw new CheckoutError('INVALID_CART', 400)
	let subtotalCents = 0
	let discountCents = 0
	let germanGrossCents = 0
	let totalWeightGrams = 0
	for (const item of validated.data.items) {
		const product = products.find(product => product.id === item.id)
		if (!product) throw new CheckoutError('INVALID_CART', 400)
		if (!product.inStock) throw new CheckoutError('UNAVAILABLE_PRODUCT')
		if (product.variants) {
			if (!item.variantId) throw new CheckoutError('VARIANT_REQUIRED')
			const variant = product.variants.find(variant => variant.id === item.variantId)
			if (!variant) throw new CheckoutError('INVALID_VARIANT')
			if (!variant.inStock) throw new CheckoutError('UNAVAILABLE_PRODUCT')
		} else if (item.variantId) {
			throw new CheckoutError('INVALID_VARIANT')
		}
		const price = getDiscountedPrice(product.price, product.discount)
		const unitCents = Math.round(price * 100)
		subtotalCents += unitCents * item.quantity
		discountCents += (Math.round(product.price * 100) - unitCents) * item.quantity
		germanGrossCents += Math.round(getGermanGrossPrice(price) * 100) * item.quantity
		totalWeightGrams += product.weightGrams * item.quantity
	}
	if (!Number.isSafeInteger(subtotalCents) || subtotalCents <= 1) throw new CheckoutError('INVALID_CART', 400)
	const weightBand = SHIPPING_WEIGHT_LIMITS.findIndex(limit => totalWeightGrams <= limit)
	if (totalWeightGrams > MAX_SHIPPING_WEIGHT_GRAMS) throw new CheckoutError('WEIGHT_LIMIT')
	const vatRate = vatExempt && country !== 'DE' ? 0 : VAT_RATES[country as keyof typeof VAT_RATES]
	// Match the rounded unit gross prices published on product pages and in the feed.
	const productVatCents = country === 'DE' ? germanGrossCents - subtotalCents : Math.round(subtotalCents * vatRate / 100)
	const productsGrossCents = subtotalCents + productVatCents
	const shippingZone = country === 'DE' ? 'germany'
		: country === 'CH' ? 'switzerland'
		: ASIA_AND_GULF.includes(country) ? 'asiaAndGulf'
		: country === 'CA' ? 'northAmerica'
		: country === 'AU' || country === 'NZ' ? 'oceania'
		: REST_OF_EUROPE.includes(country) ? 'restOfEurope' : 'eu'
	const shippingCents = country === 'DE' && productsGrossCents >= 5000
		? 0
		: SHIPPING_RATES[shippingZone][weightBand]
	// Delivery prices are final amounts: extract their VAT, do not add it again.
	const shippingVatCents = shippingCents - Math.round(shippingCents * 100 / (100 + vatRate))
	return {
		totalWeightGrams,
		subtotalCents, discountCents, productVatCents, shippingCents, shippingVatCents,
		vatCents: productVatCents + shippingVatCents,
		vatRate, totalCents: productsGrossCents + shippingCents,
	}
}
