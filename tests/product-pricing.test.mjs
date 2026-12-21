import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))

function loadModule(relativePath, lng = 'de') {
	const filename = path.join(root, relativePath)
	if (filename.endsWith('.json')) return JSON.parse(readFileSync(filename, 'utf8'))
	const translations = JSON.parse(readFileSync(path.join(root, `app/i18n/locales/${lng}/translations.json`), 'utf8'))
	const t = key => {
		const value = key.split('.').reduce((copy, part) => copy?.[part], translations)
		assert.ok(typeof value === 'string' || Array.isArray(value), `Missing translation: ${key}`)
		return value
	}
	const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
	}).outputText
	const exports = {}
	const localRequire = name => {
		if (name === '@/app/i18n') return { getT: async () => ({ t }) }
		if (name === '@/app/i18n/client') return { useT: () => ({ t }) }
		if (name === 'next/link') return { __esModule: true, default: 'a' }
		if (name === 'next/image') return { __esModule: true, default: props => createElement('img', { ...props, fill: undefined }) }
		if (name === 'next/navigation') return { notFound() { throw new Error('Unexpected missing product') } }
		if (name === '../stores/CartStore') return { useCartStore: selector => selector({ addItem() {}, increase() {}, decrease() {}, remove() {} }) }
		if (name === 'react-toastify') return { toast: { success() {} } }
		if (name === './Button' || name === '../ui/Button') return loadModule('src/components/ui/Button.tsx', lng)
		if (name === './PriceInfoTooltip') return loadModule('src/components/ui/PriceInfoTooltip.tsx', lng)
		if (name === './LinkButton') return { __esModule: true, default: ({ children, href }) => createElement('a', { href }, children) }
		if (['@/src/components/products/MobileCarousel', '@/src/components/ui/FaqAccordeon'].includes(name)) {
			return { __esModule: true, default: () => null }
		}
		if (name.startsWith('@/')) {
			const relative = name.slice(2)
			return loadModule(relative + (path.extname(relative) ? '' : existsSync(path.join(root, relative + '.tsx')) ? '.tsx' : '.ts'), lng)
		}
		return require(name)
	}
	vm.runInNewContext(`(function(require, exports) { ${compiled}\n })`, { URL }, { filename })(localRequire, exports)
	return exports
}

const { products: catalog } = loadModule('src/data/products.ts')
const products = catalog.filter(product => !product.variants)
const { getGermanGrossPrice, getDiscountedPrice, GERMAN_VAT_RATE } = loadModule('src/lib/pricing.ts')
const { calculateQuote, VAT_RATES } = loadModule('src/lib/checkout.ts')
const expectedGross = [6.07, 11.08, 6.07, 95.19, 118.99, 17.73]
const expectedSale = [4.25, 7.76, 4.25, 47.6, 59.5, 12.41]

const stickerProducts = catalog.filter(product => product.variants)

test('sticker catalog applies 30% off both packs with approved photos and 2 g pack weights', () => {
	assert.deepEqual(Array.from(stickerProducts, product => [product.id, product.sku, product.price]), [
		[6, 'ind-stickers-display', 2.1], [7, 'ind-stickers-frame', 2.69],
	])
	const images = [
		['/assets/display/display-stickers.png', '/assets/display/display-nails.png', '/assets/display/display-nails-2.png', '/assets/display/display-nails-4.png'],
		['/assets/frame/frame-nails-4.png', '/assets/frame/frame-nails-3.png', '/assets/frame/frame-nails-2.png', '/assets/cabinet/cabinet-nails-2.png'],
	]
	for (const [index, product] of stickerProducts.entries()) {
		assert.equal(product.inStock, true)
		assert.equal(product.weightGrams, 2)
		assert.equal(product.discount, 30)
		assert.equal(getGermanGrossPrice(product.price), [2.5, 3.2][index])
		assert.equal(getDiscountedPrice(product.price, product.discount), [1.47, 1.88][index])
		assert.equal(getGermanGrossPrice(getDiscountedPrice(product.price, product.discount)), [1.75, 2.24][index])
		assert.deepEqual(Array.from(product.images), images[index])
		for (const image of product.images) assert.ok(existsSync(path.join(root, 'public', image)))
	}
})

test('sticker ranges have stable unique SKUs, exactly 15 display variants and 20 frame variants', () => {
	const [display, frame] = stickerProducts
	assert.deepEqual(Array.from(display.variants, variant => variant.series), 'ABCDEFGHIJKLMNS'.split(''))
	for (const variant of display.variants) {
		assert.equal(variant.start, 1)
		assert.equal(variant.end, 12)
	}
	const expected = ['a01-a15', 'a16-a30', 'a31-a45', 'a46-a60', 'a61-a75', 'a76-a90',
		'b01-b15', 'b16-b30', 'b31-b45', 'b46-b60', 'b61-b75', 'b76-b90',
		'c01-c15', 'c16-c30', 'c31-c45', 'c46-c60', 'c61-c75', 'c76-c90', 'd01-d15', 'd16-d30']
	assert.deepEqual(Array.from(frame.variants, variant => variant.id), expected)
	const skus = []
	for (const product of stickerProducts) for (const variant of product.variants) {
		assert.equal(variant.inStock, true)
		assert.equal(variant.end - variant.start + 1, product.id === 6 ? 12 : 15)
		assert.equal(variant.sku, `${product.sku}-${variant.id}`)
		skus.push(variant.sku)
	}
	assert.equal(skus.length, 35)
	assert.equal(new Set(skus).size, 35)
})

test('sticker imports and feed use general products while checkout requires an explicit valid variant', () => {
	const { parseMetaCheckout } = loadModule('src/lib/meta-checkout.ts')
	const { productFeedXml } = loadModule('src/lib/product-feed.ts')
	const xml = productFeedXml()
	for (const product of stickerProducts) {
		assert.throws(() => calculateQuote({ items: [{ id: product.id, quantity: 1 }] }, 'DE'), error => error.code === 'VARIANT_REQUIRED')
		const result = parseMetaCheckout({ products: `${product.sku}:1` })
		assert.equal(result.ok, true)
		assert.equal(result.items[0].variantId, undefined)
		assert.ok(xml.includes(`<g:id>${product.sku}</g:id>`))
		assert.ok(calculateQuote({ items: [{ id: product.id, quantity: 1, variantId: product.variants[0].id }] }, 'DE').totalCents > 0)
	}
})

for (const lng of ['de', 'en', 'pl']) {
	test(`cart shows numbering as text after selection and only unconfigured stickers have a select in ${lng}`, () => {
		const { default: CartProduct } = loadModule('src/components/ui/CartProduct.tsx', lng)
		for (const product of stickerProducts) {
			const item = { id: product.id, name: product.name, slug: product.slug, price: product.price, image: product.images[0], quantity: 2 }
			for (const variant of product.variants) {
				const html = renderToStaticMarkup(createElement(CartProduct, { product: { ...item, variantId: variant.id } }))
				const range = `${variant.series}${String(variant.start).padStart(2, '0')}–${variant.series}${String(variant.end).padStart(2, '0')}`
				assert.ok(html.includes(`>${range}</p>`), 'chosen range remains visible')
				assert.ok(!html.includes('<select'), 'chosen range cannot be edited in the cart')
				assert.ok(!html.match(/^<div[^>]*class="[^"]*flex-wrap/), 'configured items keep the ordinary cart layout')
			}
			for (const variantId of [undefined, 'not-a-variant']) {
				const html = renderToStaticMarkup(createElement(CartProduct, { product: { ...item, variantId } }))
				assert.equal((html.match(/<select\b/g) || []).length, 1, 'unconfigured Meta items require numbering')
			}
		}
	})

	test(`every product shows four unique recommendations, excluding itself, in ${lng}`, async () => {
		const detail = loadModule('app/[lng]/produkte/[slug]/page.tsx', lng)
		for (const product of catalog) {
			const html = renderToStaticMarkup(await detail.default({ params: Promise.resolve({ lng, slug: product.slug }) }))
			const recommendations = html.split('<section').at(-1)
			assert.equal((recommendations.match(/<h3\b/g) || []).length, 4, product.name)
			const links = new Set(Array.from(recommendations.matchAll(/href="([^"]+)"/g), match => match[1]))
			assert.equal(links.size, 4, product.name)
			assert.ok(!links.has(`/${lng}/produkte/${product.slug}`), product.name)
			assert.deepEqual(Array.from(recommendations.matchAll(/data-aos-delay="([0-9]+)"/g), match => Number(match[1])), [0, 100, 200, 300], product.name)
			assert.equal((recommendations.match(/data-aos-duration="600"/g) || []).length, 4, product.name)
		}
	})

	test(`sticker pages, metadata, catalog and recommendations are localized without dimensions or unconfigured purchase in ${lng}`, async () => {
		const translations = JSON.parse(readFileSync(path.join(root, `app/i18n/locales/${lng}/translations.json`), 'utf8'))
		const { default: ProductCard } = loadModule('src/components/ui/ProductCard.tsx', lng)
		const { default: MoreCard } = loadModule('src/components/ui/MoreCard.tsx', lng)
		const detail = loadModule('app/[lng]/produkte/[slug]/page.tsx', lng)
		const { default: sitemap } = loadModule('app/sitemap.ts', lng)
		for (const product of stickerProducts) {
			const url = `https://www.iwonnaildisplay.de/${lng}/produkte/${product.slug}`
			const title = translations.products.products[product.name]
			const description = translations.products.description[product.name]
			assert.ok(title.length > 10)
			assert.ok(description.length > 50)
			assert.ok(Array.isArray(translations.products.features[product.name]))
			assert.ok(translations.products.includes[product.name][0].includes(product.id === 6 ? '24' : '30'))
			assert.equal(translations.images.products[product.name].length, product.images.length)
			for (const alt of translations.images.products[product.name]) assert.ok(alt.length > 10)
			for (const component of [ProductCard, MoreCard]) {
				const html = renderToStaticMarkup(createElement(component, { item: product, product, lng }))
				assert.ok(html.includes(renderToStaticMarkup(title)))
				assert.ok(html.includes(renderToStaticMarkup(translations.products.details)))
				assert.ok(!html.includes(renderToStaticMarkup(translations.products.add)))
				assert.ok(html.includes('<del'))
				assert.ok(html.includes(getGermanGrossPrice(product.price).toFixed(2).replace('.', ',') + '€'))
				assert.ok(html.includes(getGermanGrossPrice(getDiscountedPrice(product.price, product.discount)).toFixed(2).replace('.', ',') + '€'))
				if (component === ProductCard) {
					const headingClass = html.match(/<h2 class="([^"]+)"/)?.[1]
					assert.ok(headingClass?.split(' ').includes('truncate'))
					assert.ok(!headingClass.includes('break-words'))
				}
			}
			const params = Promise.resolve({ lng, slug: product.slug })
			const html = renderToStaticMarkup(await detail.default({ params }))
			assert.ok(html.includes(`<h1`))
			assert.ok(html.includes(renderToStaticMarkup(title)))
			assert.ok(html.includes(renderToStaticMarkup(description)))
			assert.ok(!html.includes(renderToStaticMarkup(translations.products.dimensions.title)))
			assert.ok(html.includes('application/ld+json'))
			assert.equal((html.match(/<select\b/g) || []).length, 1)
			assert.ok(html.includes(renderToStaticMarkup(translations.products.numbering.label)))
			assert.ok(html.includes(renderToStaticMarkup(translations.products.numbering.empty)))
			const compatible = product.id === 6 ? ['display', 'nails', 'transparent'] : ['frame', 'cabinet', 'magnetic']
			for (const name of compatible) assert.ok(html.includes(`href="/${lng}/produkte/${catalog.find(product => product.name === name).slug}"`))
			const metadata = await detail.generateMetadata({ params }, Promise.resolve({ openGraph: { images: [] } }))
			assert.equal(metadata.alternates.canonical, url)
			assert.ok(metadata.description.length > 50)
			assert.equal(metadata.openGraph.images[0], product.images[0])
			for (const language of ['de', 'en', 'pl']) assert.ok(metadata.alternates.languages[language].includes(`/${language}/produkte/${product.slug}`))
			assert.ok(sitemap().some(entry => entry.url === url))
		}
		for (const product of products) {
			const html = renderToStaticMarkup(await detail.default({ params: Promise.resolve({ lng, slug: product.slug }) }))
			assert.ok(!html.includes('<select'), 'products without variants keep their existing controls')
			const sticker = stickerProducts.find(sticker => sticker.id === (['nails', 'transparent', 'display'].includes(product.name) ? 6 : 7))
			assert.ok(html.includes(`href="/${lng}/produkte/${sticker.slug}"`))
		}
	})
}

test('configured discounts preserve base prices and round discounted net prices to cents', () => {
	assert.deepEqual(Array.from(products, product => product.discount), [30, 30, 30, 50, 50, 30])
	const expectedNet = [3.57, 6.52, 3.57, 40, 50, 10.43]
	for (const product of products) {
		assert.equal(getDiscountedPrice(product.price, product.discount), expectedNet[product.id])
		assert.equal(getGermanGrossPrice(getDiscountedPrice(product.price, product.discount)), expectedSale[product.id])
		assert.equal(getDiscountedPrice(product.price), product.price)
		assert.equal(getDiscountedPrice(product.price, 0), product.price)
	}
	assert.equal(getDiscountedPrice(1.01, 25), 0.76)
})

test('invalid discount configuration cannot publish invalid prices', () => {
	for (const discount of [-1, 100, 101, NaN, Infinity]) {
		assert.throws(() => getDiscountedPrice(7.2, discount), /Discount must be between 0 and 100/)
	}
})

test('German discounted prices match checkout cents without changing the base catalog', () => {
	assert.equal(GERMAN_VAT_RATE, 19)
	assert.equal(VAT_RATES.DE, GERMAN_VAT_RATE)
	assert.deepEqual(Array.from(products, product => product.price), [5.1, 9.31, 5.1, 79.99, 99.99, 14.9])
	for (const product of products) {
		assert.equal(getGermanGrossPrice(product.price), expectedGross[product.id])
		const quote = calculateQuote({ items: [{ id: product.id, quantity: 1 }] }, 'DE')
		assert.equal(Math.round(expectedSale[product.id] * 100), quote.subtotalCents + quote.productVatCents)
		assert.equal(quote.discountCents, Math.round(product.price * 100) - quote.subtotalCents)
	}
})

for (const quantity of [2, 3, 7, 12]) {
	test(`German checkout matches discounted unit gross prices for ${quantity} units`, () => {
		for (const product of products) {
			const quote = calculateQuote({ items: [{ id: product.id, quantity }] }, 'DE')
			const unitGrossCents = Math.round(expectedSale[product.id] * 100)
			assert.equal(quote.subtotalCents + quote.productVatCents, unitGrossCents * quantity)
			assert.equal(quote.subtotalCents, Math.round(getDiscountedPrice(product.price, product.discount) * 100) * quantity)
			assert.equal(quote.discountCents, Math.round(product.price * 100) * quantity - quote.subtotalCents)
		}
	})
}

test('a mixed German cart matches discounted gross prices', () => {
	const cart = { items: products.map(product => ({ id: product.id, quantity: 3 })) }
	const quote = calculateQuote(cart, 'DE')
	const expected = expectedSale.reduce((sum, price) => sum + Math.round(price * 100) * 3, 0)
	assert.equal(quote.subtotalCents + quote.productVatCents, expected)
	assert.equal(quote.shippingCents, 0)
	assert.equal(quote.totalCents, expected)
})

test('checkout retains net amounts and destination-dependent VAT', () => {
	const cart = { items: [{ id: 0, quantity: 1 }] }
	for (const [country, rate, vat] of [['DE', 19, 68], ['PL', 23, 82], ['AE', 0, 0]]) {
		const quote = calculateQuote(cart, country)
		assert.equal(quote.subtotalCents, 357)
		assert.equal(quote.vatRate, rate)
		assert.equal(quote.productVatCents, vat)
	}
})

for (const lng of ['de', 'en', 'pl']) {
	test(`cart lines show German gross unit-rounded totals and savings, ignoring stored prices in ${lng}`, () => {
		const { default: CartProduct } = loadModule('src/components/ui/CartProduct.tsx', lng)
		const translations = JSON.parse(readFileSync(path.join(root, `app/i18n/locales/${lng}/translations.json`), 'utf8'))
		for (const product of catalog) for (const quantity of [1, 3, 7]) {
			const discounted = getDiscountedPrice(product.price, product.discount)
			const html = renderToStaticMarkup(createElement(CartProduct, {
				product: { ...product, price: 0.01, quantity, image: product.images[0], variantId: product.variants?.[0].id },
			}))
			const money = cents => (cents / 100).toFixed(2).replace('.', ',') + '€'
			const regularCents = Math.round(getGermanGrossPrice(product.price) * 100) * quantity
			const saleCents = Math.round(getGermanGrossPrice(discounted) * 100) * quantity
			assert.ok(html.includes(money(saleCents)))
			assert.ok(html.includes(translations.products.tax))
			assert.ok(!html.includes('(+VAT)'))
			assert.ok(!html.includes(translations.checkout.savings))
			if (regularCents > saleCents) {
				assert.ok(html.includes(money(regularCents)))
				assert.ok(html.includes(money(regularCents - saleCents)))
				assert.ok(html.includes(translations.checkout.grossSavings))
				assert.ok(html.includes('<del'))
			} else assert.ok(!html.includes('<del'))
		}
	})

	test(`both product card variants display German gross prices without net VAT captions in ${lng}`, () => {
		const { default: ProductCard } = loadModule('src/components/ui/ProductCard.tsx', lng)
		const { default: MoreCard } = loadModule('src/components/ui/MoreCard.tsx', lng)
		for (const product of products) {
			for (const html of [
				renderToStaticMarkup(createElement(ProductCard, { item: product, lng })),
				renderToStaticMarkup(createElement(MoreCard, { product, lng })),
			]) {
				assert.ok(html.includes(expectedGross[product.id].toFixed(2).replace('.', ',') + '€'))
				assert.ok(html.includes(expectedSale[product.id].toFixed(2).replace('.', ',') + '€'))
				assert.ok(html.includes('<del'))
				assert.ok(html.includes('text-[#b3263e]'))
				assert.ok(!html.includes(product.price.toFixed(2).replace('.', ',') + '€'))
				assert.ok(!html.includes('(+VAT)'))
			}
		}
	})

	test(`prices without a discount keep the ordinary presentation in ${lng}`, () => {
		const { default: ProductCard } = loadModule('src/components/ui/ProductCard.tsx', lng)
		const { default: MoreCard } = loadModule('src/components/ui/MoreCard.tsx', lng)
		for (const discount of [undefined, 0]) {
			const product = { ...products[0], discount }
			for (const html of [
				renderToStaticMarkup(createElement(ProductCard, { item: product, lng })),
				renderToStaticMarkup(createElement(MoreCard, { product, lng })),
			]) {
				assert.ok(html.includes('6,07€'))
				assert.ok(!html.includes('<del'))
				assert.ok(!html.includes('text-[#b3263e]'))
			}
		}
	})

	test(`catalog hides the price notice behind six info buttons while product pages keep their notice in ${lng}`, async () => {
		const translations = JSON.parse(readFileSync(path.join(root, `app/i18n/locales/${lng}/translations.json`), 'utf8'))
		const listing = loadModule('app/[lng]/produkte/page.tsx', lng)
		const detail = loadModule('app/[lng]/produkte/[slug]/page.tsx', lng)
		const listingHtml = renderToStaticMarkup(await listing.default({ params: Promise.resolve({ lng }) }))
		const infoLabel = renderToStaticMarkup(translations.products.priceInfo)
		assert.equal(listingHtml.split(`aria-label="${infoLabel}"`).length - 1, catalog.length)
		assert.ok(!listingHtml.includes(renderToStaticMarkup(translations.products.priceNotice)))
		assert.ok(!listingHtml.includes(`href="/${lng}/versand-zahlung"`))
		for (const html of await Promise.all(products.map(async product => {
			const tree = await detail.default({ params: Promise.resolve({ lng, slug: product.slug }) })
			const html = renderToStaticMarkup(tree)
			const data = JSON.parse(html.match(/<script[^>]+type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1])
			assert.equal(data.offers.price, expectedSale[product.id].toFixed(2))
			assert.equal(data.offers.priceCurrency, 'EUR')
			assert.equal(data.offers.availability, 'https://schema.org/InStock')
			assert.equal(data.offers.itemCondition, 'https://schema.org/NewCondition')
			assert.ok(html.includes(expectedGross[product.id].toFixed(2).replace('.', ',') + '€'))
			return html
		}))) {
			assert.ok(html.includes(renderToStaticMarkup(translations.products.priceNotice)))
			assert.ok(html.includes(renderToStaticMarkup(translations.products.shippingCosts)))
			assert.ok(html.includes(`href="/${lng}/versand-zahlung"`))
			assert.doesNotMatch(html, /\(\+VAT\)|zzgl\. gesetzlicher MwSt|plus statutory VAT|plus ustawowy podatek VAT/)
		}
	})
}
