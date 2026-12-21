import assert from 'node:assert/strict'
import { randomUUID, webcrypto } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))
const environment = {
	RESEND_API_KEY: 're_test_only',
	ORDER_FROM_EMAIL: 'Shop <shop@example.invalid>',
	ORDER_OWNER_EMAIL: 'owner@example.invalid',
	PAYMENT_RECIPIENT: 'Test shop',
	PAYMENT_IBAN: 'TEST_IBAN',
	PAYMENT_BIC: 'TEST_BIC',
	PAYPAL_EMAIL: 'paypal@example.invalid',
}

// Load the actual TypeScript with an isolated environment and no real email SDK.
function loadModule(relativePath, overrides = {}, env = environment, globals = {}, cache = new Map()) {
	const filename = path.join(root, relativePath)
	if (cache.has(filename)) return cache.get(filename)
	if (filename.endsWith('.json')) return JSON.parse(readFileSync(filename, 'utf8'))
	const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
	}).outputText
	const exports = {}
	cache.set(filename, exports)
	const localRequire = name => {
		if (name in overrides) return overrides[name]
		if (name.startsWith('@/')) return loadModule(name.slice(2) + (path.extname(name) ? '' : '.ts'), overrides, env, globals, cache)
		if (name === 'zod') return require(name)
		throw new Error(`Unexpected test dependency: ${name}`)
	}
	const execute = vm.runInNewContext(`(function(require, exports, process) { ${compiled}\n })`, {
		Request, Response, URL, URLSearchParams, TextEncoder, AbortSignal, crypto: webcrypto, ...globals,
	}, { filename })
	execute(localRequire, exports, { env })
	return exports
}

function order() {
	return {
		orderId: randomUUID(),
		createdAt: new Date().toISOString(),
		lng: 'en',
		expectedTotalCents: 5950,
		expectedVatRate: 19,
		customer: {
			country: 'DE', isBusiness: false, vatId: '', companyName: '',
			firstName: 'Test', lastName: 'Buyer', address: 'Test 1', zipCode: '12345', city: 'Test',
			email: 'buyer@example.invalid', terms: true,
		},
		cart: { items: [{ id: 4, quantity: 1 }] },
	}
}

function harness({ env = environment, mode, overrides = {}, fetch = async () => { throw new Error('Unexpected network access') } } = {}) {
	const calls = []
	const deliveries = new Map()
	let firstCall = true
	class Resend {
		batch = {
			send: async (emails, options) => {
				calls.push({ emails, options })
				assert.equal(options.batchValidation, 'strict')
				const serialized = JSON.stringify(emails)
				const previous = deliveries.get(options.idempotencyKey)
				if (previous && previous !== serialized) return { error: { name: 'invalid_idempotent_request' } }
				if (mode === 'reject') return { error: { name: 'validation_error' } }
				if (mode === 'incomplete') return { data: { data: [{ id: 'one' }] }, error: null }
				deliveries.set(options.idempotencyKey, serialized)
				if (mode === 'lost-response' && firstCall) {
					firstCall = false
					throw new Error('Connection lost after acceptance')
				}
				return { data: { data: emails.map((_, i) => ({ id: String(i) })) }, error: null }
			},
		}
	}
	const route = loadModule('app/api/order/route.ts', { ...overrides, resend: { Resend } }, env, { fetch })
	const quoteRoute = loadModule('app/api/order/quote/route.ts', overrides, env, { fetch })
	return {
		calls, deliveries,
		quote: async body => quoteRoute.POST(new Request('http://localhost/api/order/quote', {
			method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
		})),
		post: async body => route.POST(new Request('http://localhost/api/order', {
			method: 'POST', headers: { 'Content-Type': 'application/json' },
			body: typeof body === 'string' ? body : JSON.stringify(body),
		})),
	}
}

for (const lng of ['de', 'pl', 'en']) {
	test(`new nail-tip prices reach quotes, both emails and the amount to pay (${lng})`, async () => {
		const api = harness()
		const body = order()
		body.lng = lng
		body.cart.items = [{ id: 0, quantity: 1 }, { id: 1, quantity: 1 }, { id: 2, quantity: 1 }]
		body.expectedTotalCents = 2145
		const response = await api.quote({ cart: body.cart, delivery: { country: 'DE', isBusiness: false, vatId: '' } })
		assert.equal(response.status, 200)
		const { quote } = await response.json()
		assert.equal(quote.subtotalCents, 1366)
		assert.equal(quote.productVatCents, 260)
		assert.equal(quote.discountCents, 585)
		assert.equal(quote.totalWeightGrams, 305)
		assert.equal(quote.totalCents, 2145)
		const accepted = await api.post(body)
		assert.equal(accepted.status, 200)
		assert.equal((await accepted.json()).totalWithShipping, 21.45)
		for (const [index, email] of api.calls[0].emails.entries()) {
			const language = index === 0 ? 'de' : lng
			for (const cents of [357, 652, 2145]) {
				assert.ok(email.html.includes(new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR' }).format(cents / 100)))
			}
		}
	})

	test(`mixed sticker orders keep numbering without SKUs in both emails (${lng})`, async () => {
		const body = order()
		body.lng = lng
		body.cart.items = [
			{ id: 0, quantity: 1 }, { id: 6, quantity: 2, variantId: 'a01-a12' },
			{ id: 6, quantity: 3, variantId: 'b01-b12' }, { id: 7, quantity: 1, variantId: 'd16-d30' },
		]
		const { calculateQuote } = loadModule('src/lib/checkout.ts')
		const quote = calculateQuote(body.cart, 'DE')
		body.expectedTotalCents = quote.totalCents
		assert.equal(quote.totalCents, 2043)
		assert.equal(quote.totalWeightGrams, 112)
		const api = harness()
		const preview = await api.quote({ cart: body.cart, delivery: { country: 'DE', isBusiness: false, vatId: '' } })
		assert.equal(preview.status, 200)
		assert.equal((await preview.json()).quote.totalCents, 2043)
		assert.equal((await api.post(body)).status, 200)
		assert.equal(api.calls.length, 1)
		for (const message of api.calls[0].emails) {
			for (const value of ['A01–A12', 'B01–B12', 'D16–D30']) {
				assert.ok(message.html.includes(value), value)
			}
			assert.ok(!message.html.includes('SKU:'))
			assert.ok(!message.html.includes('ind-stickers-'))
		}
		for (const [index, message] of api.calls[0].emails.entries()) {
			const money = cents => new Intl.NumberFormat(index === 0 ? 'de' : lng, { style: 'currency', currency: 'EUR' }).format(cents / 100)
			for (const cents of [294, 441, 188, 549, 2043]) assert.ok(message.html.includes(money(cents)))
		}
		const german = JSON.parse(readFileSync(path.join(root, 'app/i18n/locales/de/translations.json'), 'utf8'))
		assert.ok(api.calls[0].emails.find(message => message.to === environment.ORDER_OWNER_EMAIL).html.includes(german.products.numbering.label))
	})
}

for (const [id, oldTotal] of [[0, 1090], [1, 1490], [2, 1090]]) {
	test(`an old cart total for updated product ${id} is requoted without sending email`, async () => {
		const api = harness()
		const body = order()
		body.cart.items = [{ id, quantity: 1 }]
		body.expectedTotalCents = oldTotal
		const response = await api.post(body)
		assert.equal(response.status, 409)
		assert.equal((await response.json()).code, 'QUOTE_CHANGED')
		assert.equal(api.calls.length, 0)
	})
}

for (const items of [
	[{ id: 6, quantity: 1 }],
	[{ id: 6, variantId: 'a01-a15', quantity: 1 }],
	[{ id: 7, variantId: 's01-s12', quantity: 1 }],
	[{ id: 0, variantId: 'a01-a12', quantity: 1 }],
	[{ id: 6, variantId: 'a01-a12', quantity: 1 }, { id: 6, variantId: 'a01-a12', quantity: 2 }],
	[{ id: 6, variantId: 'a01-a12', quantity: 1, sku: 'fake' }],
]) test(`quote and order reject invalid sticker lines without sending: ${JSON.stringify(items)}`, async () => {
	const body = order()
	body.cart.items = items
	const api = harness()
	assert.ok((await api.quote({ cart: body.cart, delivery: { country: 'DE', isBusiness: false, vatId: '' } })).status >= 400)
	assert.ok((await api.post(body)).status >= 400)
	assert.equal(api.calls.length, 0)
})

const invalidCases = {
	'empty cart': body => { body.cart.items = [] },
	'negative quantity': body => { body.cart.items[0].quantity = -1 },
	'zero quantity': body => { body.cart.items[0].quantity = 0 },
	'fractional quantity': body => { body.cart.items[0].quantity = 0.01 },
	'excessive quantity': body => { body.cart.items[0].quantity = Number.MAX_SAFE_INTEGER },
	'unknown product': body => { body.cart.items[0].id = 999 },
	'duplicate product': body => { body.cart.items.push({ ...body.cart.items[0] }) },
	'one-cent total': body => { body.cart.totalWithShipping = 0.01 },
	'negative total': body => { body.cart.totalWithShipping = -10 },
	'forged shipping': body => { body.cart.shipping = 0 },
	'forged price': body => { body.cart.items[0].price = 0.01 },
	'forged discount': body => { body.cart.items[0].discount = 99 },
	'forged savings': body => { body.cart.discountCents = 9999 },
	'forged product weight': body => { body.cart.items[0].weightGrams = 1 },
	'forged cart weight': body => { body.cart.totalWeightGrams = 1 },
	'forged product name': body => { body.cart.items[0].name = 'Another product' },
	'missing address': body => { body.customer.address = ' ' },
	'unaccepted terms': body => { body.customer.terms = false },
	'invalid email': body => { body.customer.email = 'invalid' },
	'missing retry key': body => { delete body.orderId },
	'missing country': body => { delete body.customer.country },
	'missing company name': body => { body.customer.isBusiness = true },
	'negative expected total': body => { body.expectedTotalCents = -1 },
}

for (const [name, mutate] of Object.entries(invalidCases)) {
	test(`rejects ${name} without sending email`, async () => {
		const api = harness()
		const body = order()
		mutate(body)
		assert.equal((await api.post(body)).status, 400)
		assert.equal(api.calls.length, 0)
	})
}

test('rejects malformed JSON', async () => {
	const api = harness()
	assert.equal((await api.post('{')).status, 400)
	assert.equal(api.calls.length, 0)
})

for (const key of Object.keys(environment)) {
	test(`requires ${key} before sending either email`, async () => {
		const api = harness({ env: { ...environment, [key]: '' } })
		assert.equal((await api.post(order())).status, 503)
		assert.equal(api.calls.length, 0)
	})
}

test('rejects an invalid owner address', async () => {
	const api = harness({ env: { ...environment, ORDER_OWNER_EMAIL: 'invalid' } })
	assert.equal((await api.post(order())).status, 503)
	assert.equal(api.calls.length, 0)
})

test('rejects an invalid PayPal recipient before sending email', async () => {
	const api = harness({ env: { ...environment, PAYPAL_EMAIL: 'not-an-email' } })
	assert.equal((await api.post(order())).status, 503)
	assert.equal(api.calls.length, 0)
})

for (const [lng, country, rate, amount, button] of [
	['pl', 'PL', 23, '29.55', 'Zapłać przez PayPal'],
	['de', 'DE', 19, '22.19', 'Mit PayPal bezahlen'],
	['en', 'DE', 19, '22.19', 'Pay with PayPal'],
]) {
	test(`PayPal link in ${lng} includes recipient, server total, EUR and order number`, async () => {
		const recipient = 'payments+shop@example.invalid'
		const api = harness({ env: { ...environment, PAYPAL_EMAIL: ` ${recipient} ` } })
		const body = order()
		body.lng = lng
		body.customer.country = country
		body.cart.items = [{ id: 0, quantity: 4 }]
		body.expectedVatRate = rate
		body.expectedTotalCents = Math.round(Number(amount) * 100)
		const response = await api.post(body)
		assert.equal(response.status, 200)
		const { orderNumber } = await response.json()
		const html = api.calls[0].emails[1].html
		const href = html.match(/href="(https:\/\/www\.paypal\.com\/cgi-bin\/webscr\?[^"]+)"/)?.[1]
		assert.ok(href)
		assert.ok(href.includes('&amp;'))
		const url = new URL(href.replaceAll('&amp;', '&'))
		assert.equal(url.origin, 'https://www.paypal.com')
		assert.equal(url.searchParams.get('cmd'), '_xclick')
		assert.equal(url.searchParams.get('business'), recipient)
		assert.equal(url.searchParams.get('amount'), amount)
		assert.equal(url.searchParams.get('currency_code'), 'EUR')
		assert.equal(url.searchParams.get('item_number'), orderNumber)
		assert.ok(url.searchParams.get('item_name').includes(orderNumber))
		assert.equal(url.searchParams.get('shipping'), '0.00')
		assert.equal(url.searchParams.get('tax'), '0.00')
		assert.ok(html.includes(`>${button}</a>`))
	})
}

for (const [items, expected] of [
	[[{ id: 4, quantity: 1 }], 59.50],
	[[{ id: 0, quantity: 4 }], 22.19],
	[[{ id: 1, quantity: 10 }, { id: 0, quantity: 2 }, { id: 2, quantity: 2 }], 94.60],
	[[{ id: 1, quantity: 10 }, { id: 5, quantity: 2 }], 102.42],
	[[{ id: 1, quantity: 5 }, { id: 5, quantity: 6 }, { id: 0, quantity: 3 }], 126.01],
]) {
	test(`calculates catalog total ${expected} EUR in cents`, async () => {
		const api = harness()
		const body = order()
		body.cart.items = items
		body.expectedTotalCents = Math.round(expected * 100)
		const response = await api.post(body)
		assert.equal(response.status, 200)
		assert.equal((await response.json()).totalWithShipping, expected)
		assert.equal(api.calls[0].emails.length, 2)
		for (const [index, email] of api.calls[0].emails.entries()) {
			const formatted = new Intl.NumberFormat(index === 0 ? 'de' : 'en', { style: 'currency', currency: 'EUR' }).format(expected)
			assert.ok(email.html.includes(formatted))
		}
	})
}

test('uses server-side translated names and sends both messages as one batch', async () => {
	const api = harness()
	const body = order()
	body.lng = 'de'
	assert.equal((await api.post(body)).status, 200)
	assert.equal(api.calls.length, 1)
	assert.equal(api.calls[0].emails[0].to, environment.ORDER_OWNER_EMAIL)
	assert.equal(api.calls[0].emails[1].to, body.customer.email)
	const translations = JSON.parse(readFileSync(path.join(root, 'app/i18n/locales/de/translations.json'), 'utf8'))
	assert.ok(api.calls[0].emails[1].html.includes(translations.products.products.cabinet))
})

for (const [lng, ownerLabel] of [['pl', 'Właściciel'], ['de', 'Inhaber'], ['en', 'Owner']]) {
	test(`includes company footer, bank details and contact reply address in ${lng}`, async () => {
		const api = harness({ env: { ...environment, PAYMENT_RECIPIENT: 'Recipient <test>' } })
		const body = order()
		body.lng = lng
		assert.equal((await api.post(body)).status, 200)
		const customerEmail = api.calls[0].emails[1]
		assert.equal(customerEmail.replyTo, 'Iwon@iwonnaildisplay.de')
		assert.equal(customerEmail.from, environment.ORDER_FROM_EMAIL)
		assert.ok(customerEmail.html.includes('Recipient &lt;test&gt;'))
		assert.ok(customerEmail.html.includes(environment.PAYMENT_IBAN))
		assert.ok(customerEmail.html.includes(environment.PAYMENT_BIC))
		for (const [index, email] of api.calls[0].emails.entries()) {
			for (const value of [
				`${index === 0 ? 'Inhaber' : ownerLabel}: Tomasz Ptaszynski`, 'Grillparzerstr. 12', '40699 Erkrath',
				'href="tel:+491773500405"', 'href="https://www.iwonnaildisplay.de/"',
				'href="mailto:Iwon@iwonnaildisplay.de"', 'DE238234451', '147/5193/3161',
			]) assert.ok(email.html.includes(value), value)
		}
	})
}

for (const lng of ['pl', 'en', 'de']) {
	test(`owner order email stays fully German for ${lng} checkout without changing customer language`, async () => {
		const api = harness()
		const body = order()
		const { products: catalog } = loadModule('src/data/products.ts')
		const products = catalog.filter(product => !product.variants)
		const { calculateQuote } = loadModule('src/lib/checkout.ts')
		body.lng = lng
		body.cart.items = products.map(product => ({ id: product.id, quantity: 1 }))
		Object.assign(body.customer, { country: 'PL', isBusiness: true, companyName: 'Salon Testowy', message: 'Wiadomosc od klienta' })
		const quote = calculateQuote(body.cart, 'PL')
		body.expectedTotalCents = quote.totalCents
		body.expectedVatRate = quote.vatRate
		const response = await api.post(body)
		assert.equal(response.status, 200)
		const { orderNumber } = await response.json()
		const [owner, customer] = api.calls[0].emails
		const german = JSON.parse(readFileSync(path.join(root, 'app/i18n/locales/de/translations.json'), 'utf8'))
		const localized = JSON.parse(readFileSync(path.join(root, `app/i18n/locales/${lng}/translations.json`), 'utf8'))
		assert.equal(owner.subject, `Neue Bestellung #${orderNumber}`)
		for (const value of ['lang="de"', 'Kundendaten', 'Vor- und Nachname:', 'E-Mail:', 'Nachricht:', 'Lieferadresse', 'Zu verpackende Artikel', 'Versandgewicht (inkl. Verpackung):', 'Menge', 'Preis', 'Polen', 'Inhaber: Tomasz Ptaszynski', 'Salon Testowy', body.customer.message]) {
			assert.ok(owner.html.includes(value), value)
		}
		for (const product of products) {
			assert.ok(owner.html.includes(german.products.products[product.name]))
			assert.ok(customer.html.includes(localized.products.products[product.name]))
		}
		for (const labels of [german.checkout.netProducts, german.checkout.productVat, german.checkout.grossShipping, german.checkout.includedVat, german.checkout.companyName, german.checkout.vatId]) {
			assert.ok(owner.html.includes(labels), labels)
		}
		assert.ok(owner.html.includes(new Intl.NumberFormat('de', { style: 'currency', currency: 'EUR' }).format(quote.totalCents / 100)))
		assert.ok(customer.html.includes(localized.checkout.netProducts))
		assert.ok(owner.html.includes(german.checkout.savings))
		assert.ok(customer.html.includes(localized.checkout.savings))
		for (const [email, copy, lng] of [[owner, german, 'de'], [customer, localized, body.lng]]) {
			for (const cents of [357, 652, 4000, 5000, 1043]) {
				const money = new Intl.NumberFormat(lng, { style: 'currency', currency: 'EUR' }).format(cents / 100)
				assert.ok(email.html.includes(`${copy.products.salePrice}: ${money}</span>`))
			}
			assert.ok(email.html.includes('<del'))
		}
		assert.ok(customer.html.includes(new Intl.NumberFormat(lng, { style: 'currency', currency: 'EUR' }).format(quote.totalCents / 100)))
		assert.ok(!customer.html.includes('Zu verpackende Artikel'))
	})
}

test('lost response retries keep the same order number and provider idempotency key', async () => {
	const api = harness({ mode: 'lost-response' })
	const body = order()
	assert.equal((await api.post(body)).status, 502)
	const response = await api.post(body)
	assert.equal(response.status, 200)
	const { orderNumber } = await response.json()
	assert.match(orderNumber, /^IND-\d{10}$/)
	for (const email of api.calls[0].emails) {
		assert.ok(email.subject.includes(orderNumber))
		assert.ok(email.html.includes(orderNumber))
		assert.ok(!email.html.includes(body.orderId))
	}
	assert.equal(api.calls[0].options.idempotencyKey, `order/${body.orderId}`)
	assert.equal(api.deliveries.size, 1)
	assert.equal(JSON.stringify(api.calls[0]), JSON.stringify(api.calls[1]))
})

test('concurrent requests use the same batch identity', async () => {
	const api = harness()
	const body = order()
	const responses = await Promise.all([api.post(body), api.post(body)])
	assert.ok(responses.every(response => response.status === 200))
	assert.equal(api.deliveries.size, 1)
})

for (const mode of ['reject', 'incomplete']) {
	test(`does not report success for ${mode} batch`, async () => {
		const api = harness({ mode })
		assert.equal((await api.post(order())).status, 502)
	})
}

test('rejects retries outside the provider deduplication window', async () => {
	const api = harness()
	const body = order()
	body.createdAt = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
	const response = await api.post(body)
	assert.equal(response.status, 409)
	assert.equal((await response.json()).code, 'ORDER_EXPIRED')
	assert.equal(api.calls.length, 0)
})

test('browser retry identity survives remounts and persists no customer details', async () => {
	const saved = new Map()
	const sessionStorage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) }
	const load = () => loadModule('src/lib/order-attempt.ts', {}, {}, { sessionStorage })
	const payload = JSON.stringify({ customer: { email: 'buyer@example.invalid' }, cart: [{ id: 4, quantity: 1 }] })
	const first = await load().getOrderAttempt(payload)
	const retry = await load().getOrderAttempt(payload)
	assert.equal(first.orderId, retry.orderId)
	assert.equal(first.createdAt, retry.createdAt)
	assert.ok(![...saved.values()].join('').includes('buyer@example.invalid'))
	const different = await load().getOrderAttempt(payload + ' ')
	assert.notEqual(first.orderId, different.orderId)
	assert.equal((await load().getOrderAttempt(payload)).orderId, first.orderId)
})

for (const [country, rate, productVat, shippingVat, total] of [
	['DE', 19, 68, 83, 944],
	['PL', 23, 82, 224, 1638],
	['FI', 25.5, 91, 244, 1647],
	['EE', 24, 86, 232, 1642],
	['RO', 21, 75, 208, 1631],
	['SK', 23, 82, 224, 1638],
	['AE', 0, 0, 0, 2656],
	['QA', 0, 0, 0, 2656],
]) {
	test(`quotes and orders use ${rate}% VAT for ${country} and final delivery prices`, async () => {
		const api = harness()
		const body = order()
		body.cart.items = [{ id: 0, quantity: 1 }]
		Object.assign(body.customer, { country })
		body.expectedTotalCents = total
		body.expectedVatRate = rate
		const response = await api.quote({ cart: body.cart, delivery: { country, isBusiness: false, vatId: '' } })
		assert.equal(response.status, 200)
		const { quote } = await response.json()
		assert.equal(quote.productVatCents, productVat)
		assert.equal(quote.shippingVatCents, shippingVat)
		assert.equal(quote.vatCents, productVat + shippingVat)
		assert.equal(quote.shippingCents, country === 'DE' ? 519 : ['AE', 'QA'].includes(country) ? 2299 : 1199)
		assert.equal(quote.totalCents, total)
		const rejected = await api.post(body)
		assert.equal(rejected.status, 422)
		assert.equal((await rejected.json()).code, 'MINIMUM_ORDER')
		assert.equal(api.calls.length, 0)
	})
}

for (const [country, shipping] of [
	...['AE', 'QA', 'SA', 'KW', 'BH', 'OM', 'JP', 'KR', 'SG'].map(country => [country, 2299]),
	['CA', 2399], ['AU', 2499], ['NZ', 2499], ['CH', 1699],
	...['AL', 'AD', 'BA', 'ME', 'IS', 'XK', 'LI', 'MK', 'MD', 'NO', 'SM', 'RS', 'TR', 'UA', 'VA'].map(country => [country, 1999]),
]) {
	test(`does not use EU VIES for export orders to ${country}`, async () => {
		const api = harness()
		const body = order()
		body.cart.items = [{ id: 0, quantity: 5 }]
		Object.assign(body.customer, { country, isBusiness: true, companyName: 'Test company', vatId: `${country}123456` })
		Object.assign(body, { expectedTotalCents: 1785 + shipping, expectedVatRate: 0 })
		assert.equal((await api.post(body)).status, 200)
	})
}

test('calculates each pack with its packaging independently, including mixed variants', () => {
	const { calculateQuote } = loadModule('src/lib/checkout.ts')
	for (const [id, weightGrams, variantId] of [[0, 100], [1, 105], [2, 100], [3, 1039], [4, 2370], [5, 175], [6, 2, 'a01-a12'], [7, 2, 'd16-d30']]) {
		const variant = variantId ? { variantId } : {}
		assert.equal(calculateQuote({ items: [{ id, quantity: 1, ...variant }] }, 'DE').totalWeightGrams, weightGrams)
		assert.equal(calculateQuote({ items: [{ id, quantity: 3, ...variant }] }, 'DE').totalWeightGrams, weightGrams * 3)
	}
	assert.equal(calculateQuote({ items: [{ id: 6, quantity: 2, variantId: 'a01-a12' }, { id: 6, quantity: 3, variantId: 'b01-b12' }] }, 'DE').totalWeightGrams, 10)
})

test('recalculates mixed cart weight after quantity changes and removal', () => {
	const { calculateQuote } = loadModule('src/lib/checkout.ts')
	const cart = { items: [
		{ id: 0, quantity: 3 }, { id: 1, quantity: 2 }, { id: 2, quantity: 4 },
		{ id: 3, quantity: 1 }, { id: 4, quantity: 1 }, { id: 5, quantity: 2 },
	] }
	assert.equal(calculateQuote(cart, 'DE').totalWeightGrams, 4669)
	cart.items[5].quantity = 3
	assert.equal(calculateQuote(cart, 'DE').totalWeightGrams, 4844)
	cart.items[5].quantity = 1
	assert.equal(calculateQuote(cart, 'DE').totalWeightGrams, 4494)
	cart.items = cart.items.filter(item => item.id !== 4)
	assert.equal(calculateQuote(cart, 'DE').totalWeightGrams, 2124)
})

for (const id of [6, 7]) {
	test(`sticker ${id} cannot be ordered without numbering`, async () => {
		const api = harness()
		const body = order()
		body.cart.items = [{ id, quantity: 1 }]
		const quote = await api.quote({ cart: body.cart, delivery: { country: 'DE', isBusiness: false, vatId: '' } })
		assert.equal(quote.status, 422)
		assert.equal((await quote.json()).code, 'VARIANT_REQUIRED')
		const response = await api.post(body)
		assert.equal(response.status, 422)
		assert.equal((await response.json()).code, 'VARIANT_REQUIRED')
		assert.equal(api.calls.length, 0)
	})
}

test('quote API accepts orders between 2 and 20 kg without adding weight to customer emails', async () => {
	const api = harness()
	const body = order()
	const response = await api.quote({ cart: body.cart, delivery: { country: 'DE', isBusiness: false, vatId: '' } })
	assert.equal(response.status, 200)
	const { quote } = await response.json()
	assert.equal(quote.totalWeightGrams, 2370)
	assert.equal(quote.totalCents, body.expectedTotalCents)
	assert.equal(quote.shippingCents, 0)
	assert.equal((await api.post(body)).status, 200)
	assert.doesNotMatch(api.calls[0].emails[1].html, /totalWeightGrams|weightGrams|2370 g/)
})

for (const lng of ['pl', 'de', 'en']) {
	test(`only owner emails show server-calculated product weight for ${lng} orders`, async () => {
		const { calculateQuote } = loadModule('src/lib/checkout.ts')
		for (const [items, weight] of [
			[[{ id: 0, quantity: 4 }], '400 g (0,4 kg)'],
			[[{ id: 4, quantity: 1 }], '2370 g (2,37 kg)'],
			[[{ id: 4, quantity: 2 }, { id: 1, quantity: 3 }, { id: 5, quantity: 1 }], '5230 g (5,23 kg)'],
		]) {
			const api = harness()
			const body = order()
			body.lng = lng
			body.cart.items = items
			body.expectedTotalCents = calculateQuote(body.cart, body.customer.country).totalCents
			assert.equal((await api.post(body)).status, 200)
			const [owner, customer] = api.calls[0].emails
			assert.equal(owner.to, environment.ORDER_OWNER_EMAIL)
			assert.ok(owner.html.includes(`Versandgewicht (inkl. Verpackung):</strong> ${weight}`))
			assert.ok(!owner.html.includes('ohne Verpackung'))
			assert.equal(customer.to, body.customer.email)
			assert.ok(!customer.html.includes('Waga produktów'))
			assert.ok(!customer.html.includes(weight))
		}
	})
}

test('German free shipping threshold uses gross products, including exactly 50 EUR', () => {
	for (const [price, gross, shipping] of [[42.01, 4999, 519], [42.02, 5000, 0], [43, 5117, 0]]) {
		const { calculateQuote } = loadModule('src/lib/checkout.ts', {
			'@/src/data/products': { products: [{ id: 0, price, weightGrams: 30, inStock: true }] },
		})
		const result = calculateQuote({ items: [{ id: 0, quantity: 1 }] }, 'DE')
		assert.equal(result.totalCents, gross + shipping)
		assert.equal(result.shippingCents, shipping)
	}
})

test('discounts apply before the German free shipping threshold and preserve cent boundaries', () => {
	for (const [price, gross, shipping] of [[84.02, 4999, 519], [84.04, 5000, 0]]) {
		const { calculateQuote } = loadModule('src/lib/checkout.ts', {
			'@/src/data/products': { products: [{ id: 0, price, discount: 50, weightGrams: 30, inStock: true }] },
		})
		const quote = calculateQuote({ items: [{ id: 0, quantity: 1 }] }, 'DE')
		assert.equal(quote.subtotalCents + quote.productVatCents, gross)
		assert.equal(quote.shippingCents, shipping)
	}
	const { calculateQuote } = loadModule('src/lib/checkout.ts')
	const quote = calculateQuote({ items: [{ id: 3, quantity: 1 }] }, 'DE')
	assert.equal(quote.subtotalCents, 4000)
	assert.equal(quote.discountCents, 3999)
	assert.equal(quote.shippingCents, 519)
	assert.equal(quote.totalCents, 5279)
})

test('German branch tariffs include VAT and become free from 50 EUR after discounts in every weight band', () => {
	for (const [weightGrams, rate, shippingVat] of [[2000, 519, 83], [5000, 769, 123], [10000, 1049, 167], [20000, 1899, 303], [30000, 2399, 383]]) {
		for (const [price, expectedShipping] of [[84.02, rate], [84.04, 0]]) {
			const { calculateQuote } = loadModule('src/lib/checkout.ts', {
				'@/src/data/products': { products: [{ id: 0, price, discount: 50, weightGrams, inStock: true }] },
			})
			const quote = calculateQuote({ items: [{ id: 0, quantity: 1 }] }, 'DE')
			assert.equal(quote.subtotalCents + quote.productVatCents, expectedShipping ? 4999 : 5000)
			assert.equal(quote.shippingCents, expectedShipping)
			assert.equal(quote.shippingVatCents, expectedShipping ? shippingVat : 0)
		}
	}
})

test('removing discounts restores base checkout prices and zero savings without a migration', () => {
	const { products } = loadModule('src/data/products.ts')
	for (const discount of [undefined, 0]) {
		const { calculateQuote } = loadModule('src/lib/checkout.ts', {
			'@/src/data/products': { products: products.map(product => ({ ...product, discount })) },
		})
		const quote = calculateQuote({ items: [{ id: 4, quantity: 1 }] }, 'DE')
		assert.equal(quote.subtotalCents, 9999)
		assert.equal(quote.discountCents, 0)
		assert.equal(quote.totalCents, 11899)
	}
})

test('a stale pre-discount order is requoted rather than charging the old amount', async () => {
	const api = harness()
	const body = { ...order(), expectedTotalCents: 11899 }
	const response = await api.post(body)
	assert.equal(response.status, 409)
	assert.equal((await response.json()).code, 'QUOTE_CHANGED')
	assert.equal(api.calls.length, 0)
})

for (const [countries, prices] of [
	[['DE'], [519, 769, 1049, 1899, 2399]],
	[['AT', 'BE', 'BG', 'CY', 'CZ', 'DK', 'EE', 'GR', 'ES', 'FI', 'FR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'MC'], [1199, 2049, 2549, 3149, 4849]],
	[['CH'], [1699, 2999, 3799, 5199, 6599]],
	[['AL', 'AD', 'BA', 'ME', 'IS', 'XK', 'LI', 'MK', 'MD', 'NO', 'SM', 'RS', 'TR', 'UA', 'VA'], [1999, 3299, 4099, 5599, 7099]],
	[['AE', 'QA', 'SA', 'KW', 'BH', 'OM', 'JP', 'KR', 'SG'], [2299, 4899, 6499, 10399, 14499]],
	[['CA'], [2399, 5099, 8099, 14599, 21099]],
	[['AU', 'NZ'], [2499, 5899, 9999, 17999, 26699]],
]) {
	test(`shipping weight boundaries and final prices for ${countries.join(', ')}`, () => {
		for (const [weightGrams, band] of [[1, 0], [1999, 0], [2000, 0], [2001, 1], [4999, 1], [5000, 1], [5001, 2], [9999, 2], [10000, 2], [10001, 3], [19999, 3], [20000, 3], [20001, 4], [29999, 4], [30000, 4]]) {
			const { calculateQuote } = loadModule('src/lib/checkout.ts', {
				'@/src/data/products': { products: [{ id: 0, price: 10, weightGrams, inStock: true }] },
			})
			for (const country of countries) {
				for (const vatExempt of [false, true]) {
					const quote = calculateQuote({ items: [{ id: 0, quantity: 1 }] }, country, vatExempt)
					assert.equal(quote.shippingCents, prices[band], `${country}: ${weightGrams} g`)
					assert.equal(quote.totalCents, quote.subtotalCents + quote.productVatCents + prices[band])
				}
			}
		}
	})
}

test('cart blocks the form below the minimum or above 30 kg and updates its progress', () => {
	const React = require('react')
	const { renderToStaticMarkup } = require('react-dom/server')
	let quantity = 301
	let continueButton
	const { default: CartModal } = loadModule('src/components/ui/CartModal.tsx', {
		react: React,
		'react/jsx-runtime': require('react/jsx-runtime'),
		'@/app/i18n/client': { useT: () => ({ t: key => key }) },
		'../stores/modalStore': { __esModule: true, default: selector => selector({ closeModal() {} }) },
		'../stores/CartStore': { useCartStore: selector => selector({ items: [{ id: 0, quantity }] }) },
		'./Modal': { __esModule: true, default: ({ children }) => React.createElement('div', null, children) },
		'./Button': { __esModule: true, default: ({ children, restClass, variant, ...props }) => {
			if (children === 'cart.quote') continueButton = { ...props, restClass }
			return React.createElement('button', { ...props, className: restClass, 'data-variant': variant }, children)
		} },
		'./CartProduct': { __esModule: true, default: () => null },
		'./OrderForm': { __esModule: true, default: () => { throw new Error('Blocked form must not render') } },
		'./LogoLink': { __esModule: true, default: () => null },
		'./CompatibleProducts': { __esModule: true, default: () => null },
	})
	for (const [count, blocked] of [[301, true], [300, false], [299, false], [301, true], [2, false], [3, false], [1, false]]) {
		quantity = count
		const html = renderToStaticMarkup(React.createElement(CartModal))
		const belowMinimum = count * 425 < 1000
		assert.equal(continueButton.disabled, blocked || belowMinimum)
		assert.ok(continueButton.restClass.includes('disabled:bg-grayscale-200'))
		assert.ok(continueButton.restClass.includes('disabled:hover:bg-grayscale-200'))
		assert.ok(continueButton.restClass.includes('disabled:cursor-not-allowed'))
		assert.equal(Boolean(continueButton['aria-describedby']), blocked || belowMinimum)
		assert.equal(html.includes('checkout.errors.WEIGHT_LIMIT'), blocked)
		assert.equal(html.includes('mailto:Iwon@iwonnaildisplay.de'), blocked)
		assert.equal(html.includes('checkout.minimumPolicy'), false)
		assert.equal(html.includes('checkout.minimumCartTitle'), belowMinimum)
		assert.equal(html.includes('checkout.minimumEstimate'), belowMinimum)
		assert.equal(html.includes('role="progressbar"'), belowMinimum)
		if (belowMinimum) {
			assert.ok(html.includes(`aria-valuenow="${count * 425}"`))
			assert.ok(html.includes('aria-valuemax="1000"'))
		}
	}
})

test('all destinations including Germany accept exactly 30 kg and block heavier orders', () => {
	for (const weightGrams of [20000, 20001, 30000, 30001, 31500, 31501]) {
		const { calculateQuote, VAT_RATES } = loadModule('src/lib/checkout.ts', {
			'@/src/data/products': { products: [{ id: 0, price: 100, weightGrams, inStock: true }] },
		})
		for (const country of Object.keys(VAT_RATES)) {
			const quote = () => calculateQuote({ items: [{ id: 0, quantity: 1 }] }, country)
			if (weightGrams <= 30000) assert.doesNotThrow(quote, country)
			else assert.throws(quote, error => error.code === 'WEIGHT_LIMIT' && error.status === 422, country)
		}
	}
})

for (const country of ['DE', 'PL', 'CH', 'NO', 'MC', 'AE', 'QA', 'SA', 'KW', 'BH', 'OM', 'CA', 'AU', 'NZ', 'JP', 'KR', 'SG']) {
	test(`quote and order APIs block above the DHL limit to ${country} before VIES or email`, async () => {
		const api = harness()
		const body = order()
		body.cart.items = [{ id: 4, quantity: 15 }]
		const delivery = { country, isBusiness: true, vatId: `${country}123456789` }
		Object.assign(body.customer, delivery, { companyName: 'Test company' })
		for (const response of [await api.quote({ cart: body.cart, delivery }), await api.post(body)]) {
			assert.equal(response.status, 422)
			assert.equal((await response.json()).code, 'WEIGHT_LIMIT')
		}
		assert.equal(api.calls.length, 0)
	})
}

test('quantity changes and mixed products choose a new shipping band', () => {
	const { calculateQuote } = loadModule('src/lib/checkout.ts')
	const cart = { items: [{ id: 3, quantity: 1 }, { id: 5, quantity: 5 }] }
	assert.equal(calculateQuote(cart, 'PL').shippingCents, 1199) // 1914 g
	cart.items.push({ id: 0, quantity: 1 })
	assert.equal(calculateQuote(cart, 'PL').shippingCents, 2049)
	cart.items[0].quantity = 6
	assert.equal(calculateQuote(cart, 'PL').shippingCents, 2549)
	cart.items[0].quantity = 12
	assert.equal(calculateQuote(cart, 'PL').shippingCents, 3149)
	cart.items[0].quantity = 23
	assert.equal(calculateQuote(cart, 'PL').shippingCents, 4849)
	cart.items[0].quantity = 34
	assert.throws(() => calculateQuote(cart, 'PL'), /WEIGHT_LIMIT/)
})

test('packed catalog weights switch shipping bands when even one sticker pack exceeds a boundary', () => {
	const { calculateQuote } = loadModule('src/lib/checkout.ts')
	for (const [quantity, shipping, nextShipping] of [[20, 1199, 2049], [50, 2049, 2549], [100, 2549, 3149], [200, 3149, 4849], [300, 4849, null]]) {
		const cart = { items: [{ id: 0, quantity }] }
		const atLimit = calculateQuote(cart, 'PL')
		assert.equal(atLimit.totalWeightGrams, quantity * 100)
		assert.equal(atLimit.shippingCents, shipping)
		cart.items.push({ id: 6, quantity: 1, variantId: 'a01-a12' })
		if (nextShipping === null) {
			assert.throws(() => calculateQuote(cart, 'PL'), /WEIGHT_LIMIT/)
		} else {
			const aboveLimit = calculateQuote(cart, 'PL')
			assert.equal(aboveLimit.totalWeightGrams, quantity * 100 + 2)
			assert.equal(aboveLimit.shippingCents, nextShipping)
		}
	}
	assert.equal(calculateQuote({ items: [{ id: 4, quantity: 12 }] }, 'DE').totalWeightGrams, 28440)
	assert.throws(() => calculateQuote({ items: [{ id: 4, quantity: 13 }] }, 'DE'), /WEIGHT_LIMIT/)
})

test('Monaco uses French VAT and the EU shipping prices', async () => {
	const api = harness()
	const body = order()
	body.customer.country = 'MC'
	body.expectedTotalCents = 8049
	body.expectedVatRate = 20
	assert.equal((await api.post(body)).status, 200)
})

test('old delivery prices cannot be submitted after a shipping price change', async () => {
	const api = harness()
	const body = order()
	body.customer.country = 'PL'
	body.expectedTotalCents = 13289
	body.expectedVatRate = 23
	const response = await api.post(body)
	assert.equal(response.status, 409)
	assert.equal((await response.json()).code, 'QUOTE_CHANGED')
	assert.equal(api.calls.length, 0)
})

for (const [country, oldTotal, shipping] of [['DE', 2190, 519], ['AE', 3427, 2299], ['QA', 3427, 2299]]) {
	test(`old shipping quotes to ${country} require a refresh before email and payment details`, async () => {
		const api = harness()
		const body = order()
		body.cart.items = [{ id: 0, quantity: 4 }]
		Object.assign(body.customer, { country })
		Object.assign(body, { expectedTotalCents: oldTotal, expectedVatRate: country === 'DE' ? 19 : 0 })
		const rejected = await api.post(body)
		assert.equal(rejected.status, 409)
		assert.equal((await rejected.json()).code, 'QUOTE_CHANGED')
		assert.equal(api.calls.length, 0)
		const response = await api.quote({ cart: body.cart, delivery: { country, isBusiness: false, vatId: '' } })
		assert.equal(response.status, 200)
		const { quote } = await response.json()
		assert.equal(quote.shippingCents, shipping)
		body.expectedTotalCents = quote.totalCents
		assert.equal((await api.post(body)).status, 200)
		assert.equal(api.calls.length, 1)
	})
}

for (const price of [0, 0.01, -1]) {
	test(`rejects catalog subtotal ${price} before delivery or VAT`, () => {
		const { calculateQuote } = loadModule('src/lib/checkout.ts', {
			'@/src/data/products': { products: [{ id: 0, price, weightGrams: 30, inStock: true }] },
		})
		assert.throws(() => calculateQuote({ items: [{ id: 0, quantity: 1 }] }, 'DE'), /INVALID_CART/)
	})
}

for (const country of ['RU', 'BY', 'OTHER']) {
	test(`requires manual quotes for unsupported destinations: ${country}`, async () => {
		const api = harness()
		const body = order()
		body.customer.country = country
		const response = await api.post(body)
		assert.equal(response.status, 422)
		assert.equal((await response.json()).code, 'MANUAL_QUOTE')
		const quoted = await api.quote({ cart: body.cart, delivery: { country, isBusiness: false, vatId: '' } })
		assert.equal(quoted.status, 422)
		assert.equal(api.calls.length, 0)
	})
}

test('changing the expected price or VAT never changes the server calculation', async () => {
	for (const changes of [{ expectedTotalCents: 1 }, { expectedVatRate: 0 }]) {
		const api = harness()
		const response = await api.post({ ...order(), ...changes })
		assert.equal(response.status, 409)
		assert.equal((await response.json()).code, 'QUOTE_CHANGED')
		assert.equal(api.calls.length, 0)
	}
})

test('all UK orders require email regardless of value, weight, postcode or customer type', async () => {
	for (const [isBusiness, zipCode, vatId] of [[false, 'SW1A 1AA', ''], [true, 'SW1A 1AA', ''], [true, 'SW1A 1AA', 'GB123456789'], [false, ' bt1 1aa ', '']]) {
		const api = harness({ fetch: async () => assert.fail('No network lookup for UK orders') })
		const body = order()
		const delivery = { country: 'GB', isBusiness, vatId }
		Object.assign(body.customer, delivery, { zipCode, companyName: isBusiness ? 'UK company' : '' })
		for (const items of [[{ id: 0, quantity: 1 }], [{ id: 4, quantity: 3 }], [{ id: 4, quantity: 10 }]]) {
			body.cart.items = items
			for (const response of [await api.quote({ cart: body.cart, delivery }), await api.post(body)]) {
				assert.equal(response.status, 422)
				assert.equal((await response.json()).code, 'UK_MANUAL_QUOTE')
			}
		}
		assert.equal(api.calls.length, 0)
	}
})

test('all US orders require individual shipping arrangements before VIES or email', async () => {
	for (const isBusiness of [false, true]) {
		const api = harness({ fetch: async () => assert.fail('No network lookup for US orders') })
		const body = order()
		const delivery = { country: 'US', isBusiness, vatId: isBusiness ? 'US123456789' : '' }
		Object.assign(body.customer, delivery, { zipCode: '10001', companyName: isBusiness ? 'US company' : '' })
		for (const items of [[{ id: 0, quantity: 1 }], [{ id: 4, quantity: 3 }], [{ id: 4, quantity: 15 }]]) {
			body.cart.items = items
			for (const response of [await api.quote({ cart: body.cart, delivery }), await api.post(body)]) {
				assert.equal(response.status, 422)
				assert.equal((await response.json()).code, 'US_MANUAL_QUOTE')
			}
		}
		assert.equal(api.calls.length, 0)
	}
})

test('business customers without VAT ID and domestic companies still pay VAT', async () => {
	for (const [country, vatId, total, rate] of [['DE', 'DE123456789', 5950, 19], ['PL', '', 8199, 23]]) {
		const api = harness()
		const body = order()
		Object.assign(body.customer, { country, vatId, isBusiness: true, companyName: 'Test company' })
		Object.assign(body, { expectedTotalCents: total, expectedVatRate: rate })
		assert.equal((await api.post(body)).status, 200)
	}
})

test('cross-border companies get 0% only after VIES verification, with Greek and Monaco prefixes', async () => {
	for (const [country, vatId, prefix] of [['PL', 'PL1234567890', 'PL'], ['GR', 'EL123456789', 'EL'], ['MC', 'FR12345678901', 'FR']]) {
		let checks = 0
		const api = harness({ fetch: async (url, options) => {
			assert.equal(url, 'https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number')
			assert.equal(options.cache, 'no-store')
			const data = JSON.parse(options.body)
			assert.deepEqual(data, { countryCode: prefix, vatNumber: vatId.slice(2) })
			checks++
			return Response.json({ ...data, valid: true })
		} })
		const body = order()
		Object.assign(body.customer, { country, vatId, isBusiness: true, companyName: 'Company <test>' })
		Object.assign(body, { expectedTotalCents: 7049, expectedVatRate: 0 })
		const quoted = await api.quote({ cart: body.cart, delivery: { country, vatId, isBusiness: true } })
		assert.equal((await quoted.json()).quote.vatRate, 0)
		assert.equal((await api.post(body)).status, 200)
		assert.equal(checks, 2)
		for (const mail of api.calls[0].emails) {
			assert.ok(mail.html.includes('Company &lt;test&gt;'))
			assert.ok(mail.html.includes(vatId))
			assert.ok(mail.html.includes('(0%)'))
		}
	}
})

for (const lng of ['pl', 'en', 'de']) {
	test(`includes the final VIES result only in the German owner email for ${lng} checkout`, async () => {
		let checks = 0
		const api = harness({ fetch: async (url, options) => {
			assert.equal(url, 'https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number')
			checks++
			return Response.json({ ...JSON.parse(options.body), valid: true })
		} })
		const body = order()
		body.lng = lng
		Object.assign(body.customer, { country: 'PL', vatId: 'PL1234567890', isBusiness: true, companyName: 'Test company' })
		Object.assign(body, { expectedTotalCents: 7049, expectedVatRate: 0 })
		assert.equal((await api.quote({ cart: body.cart, delivery: { country: 'PL', vatId: 'PL1234567890', isBusiness: true } })).status, 200)
		assert.equal((await api.post(body)).status, 200)
		assert.equal(checks, 2)
		const [owner, customer] = api.calls[0].emails
		for (const value of ['>VIES-Prüfung</h2>', 'Ergebnis:', 'Gültige USt-IdNr. bei Bestellabgabe durch VIES bestätigt.', 'USt-IdNr.:</strong> PL1234567890', 'Lieferland:</strong> Polen', 'nicht Firmenname oder Anschrift']) {
			assert.ok(owner.html.includes(value), value)
		}
		assert.ok(!customer.html.includes('>VIES-Prüfung</h2>'))
	})
}

for (const [country, vatId, reason] of [
	['DE', 'DE123456789', 'Lieferung innerhalb Deutschlands.'],
	['PL', '', 'Keine USt-IdNr. angegeben.'],
	['AE', '', 'Lieferung außerhalb des EU-Mehrwertsteuergebiets.'],
]) {
	test(`owner email explains why VIES was not checked for ${country} with VAT ID ${vatId || 'missing'}`, async () => {
		const api = harness()
		const body = order()
		Object.assign(body.customer, { country, vatId, isBusiness: true, companyName: 'Test company' })
		const { calculateQuote } = loadModule('src/lib/checkout.ts')
		const quote = calculateQuote(body.cart, country)
		Object.assign(body, { expectedTotalCents: quote.totalCents, expectedVatRate: quote.vatRate })
		assert.equal((await api.post(body)).status, 200)
		const [owner, customer] = api.calls[0].emails
		assert.ok(owner.html.includes('>VIES-Prüfung</h2>'))
		assert.ok(owner.html.includes(`Nicht durchgeführt: ${reason}`))
		assert.ok(!owner.html.includes('Gültige USt-IdNr. bei Bestellabgabe durch VIES bestätigt.'))
		assert.ok(!customer.html.includes('>VIES-Prüfung</h2>'))
	})
}

test('private orders do not include a VIES section', async () => {
	const api = harness()
	assert.equal((await api.post(order())).status, 200)
	for (const email of api.calls[0].emails) assert.ok(!email.html.includes('>VIES-Prüfung</h2>'))
})

test('business email retries remain identical even when VIES request metadata changes', async () => {
	let checks = 0
	const api = harness({ mode: 'lost-response', fetch: async (url, options) => {
		checks++
		return Response.json({
			...JSON.parse(options.body), valid: true,
			requestDate: `2026-11-10T12:00:0${checks}Z`, requestIdentifier: `check-${checks}`,
		})
	} })
	const body = order()
	Object.assign(body.customer, { country: 'PL', vatId: 'PL1234567890', isBusiness: true, companyName: 'Test company' })
	Object.assign(body, { expectedTotalCents: 7049, expectedVatRate: 0 })
	assert.equal((await api.post(body)).status, 502)
	assert.equal((await api.post(body)).status, 200)
	assert.equal(checks, 2)
	assert.equal(api.deliveries.size, 1)
	assert.equal(JSON.stringify(api.calls[0]), JSON.stringify(api.calls[1]))
})

for (const [result, code, status] of [
	[{ valid: false, countryCode: 'PL', vatNumber: '1234567890' }, 'VAT_INVALID', 422],
	[{ valid: true, countryCode: 'DE', vatNumber: '1234567890' }, 'VAT_UNAVAILABLE', 503],
	[{ valid: true, countryCode: 'PL', vatNumber: '9999999999' }, 'VAT_UNAVAILABLE', 503],
	[{ userError: 'MS_UNAVAILABLE', valid: false }, 'VAT_UNAVAILABLE', 503],
	[{}, 'VAT_UNAVAILABLE', 503],
	[null, 'VAT_UNAVAILABLE', 503],
]) {
	test(`never grants 0% on invalid or unavailable VIES: ${JSON.stringify(result)}`, async () => {
		const api = harness({ fetch: async () => {
			if (result === null) throw new Error('Timeout')
			return Response.json(result)
		} })
		const body = order()
		Object.assign(body.customer, { country: 'PL', vatId: 'PL1234567890', isBusiness: true, companyName: 'Company' })
		const response = await api.post(body)
		assert.equal(response.status, status)
		assert.equal((await response.json()).code, code)
		assert.equal(api.calls.length, 0)
	})
}

test('VAT ID prefix must match the delivery country', async () => {
	const api = harness()
	const body = order()
	Object.assign(body.customer, { country: 'PL', vatId: 'DE123456789', isBusiness: true, companyName: 'Company' })
	const response = await api.post(body)
	assert.equal((await response.json()).code, 'VAT_INVALID')
	assert.equal(api.calls.length, 0)
})

test('accepts alphanumeric EU postcodes', async () => {
	const body = order()
	Object.assign(body.customer, { country: 'NL', zipCode: '1234 AB' })
	Object.assign(body, { expectedVatRate: 21, expectedTotalCents: 8099 })
	assert.equal((await harness().post(body)).status, 200)
})

// Independent expectations for the agreed checkout configuration, not a tax-law audit.
for (const cents of [999, 1000, 1001]) {
	test(`minimum order boundary ${cents} cents excludes delivery and uses discounted prices`, async () => {
		const product = { id: 0, name: 'nails', price: cents * 2 / 100, discount: 50, weightGrams: 30, inStock: true }
		const overrides = { '@/src/data/products': { products: [product] } }
		const { calculateQuote, getMinimumOrderShortfall, MINIMUM_ORDER_CENTS } = loadModule('src/lib/checkout.ts', overrides)
		assert.equal(MINIMUM_ORDER_CENTS, 1000)
		const body = order()
		body.customer.country = 'QA'
		body.cart.items = [{ id: 0, quantity: 1 }]
		const quote = calculateQuote(body.cart, 'QA')
		assert.equal(quote.subtotalCents, cents)
		assert.equal(quote.discountCents, cents)
		assert.equal(quote.shippingCents, 2299)
		assert.equal(getMinimumOrderShortfall(quote.subtotalCents + quote.productVatCents), Math.max(0, 1000 - cents))
		Object.assign(body, { expectedTotalCents: quote.totalCents, expectedVatRate: 0 })
		const api = harness({ overrides })
		const preview = await api.quote({ cart: body.cart, delivery: { country: 'QA', isBusiness: false, vatId: '' } })
		assert.equal(preview.status, 200)
		const response = await api.post(body)
		assert.equal(response.status, cents < 1000 ? 422 : 200)
		if (cents < 1000) assert.equal((await response.json()).code, 'MINIMUM_ORDER')
		assert.equal(api.calls.length, cents < 1000 ? 0 : 1)
		if (cents < 1000) {
			const unconfigured = harness({ overrides, env: {} })
			assert.equal((await (await unconfigured.post(body)).json()).code, 'MINIMUM_ORDER')
		}
	})
}

test('minimum follows destination VAT and verified exemption, not German reference gross', async () => {
	const api = harness({ fetch: async (url, options) => Response.json({ ...JSON.parse(options.body), valid: true }) })
	const body = order()
	body.cart.items = [{ id: 0, quantity: 2 }, { id: 7, variantId: 'd16-d30', quantity: 1 }]
	for (const [country, exempt, gross, allowed] of [['DE', false, 1074, true], ['PL', false, 1109, true], ['PL', true, 902, false], ['QA', false, 902, false]]) {
		const delivery = { country, isBusiness: exempt, vatId: exempt ? 'PL1234567890' : '' }
		Object.assign(body.customer, delivery, { companyName: exempt ? 'Test company' : '' })
		const preview = await api.quote({ cart: body.cart, delivery })
		assert.equal(preview.status, 200)
		const { quote } = await preview.json()
		assert.equal(quote.subtotalCents + quote.productVatCents, gross)
		Object.assign(body, { orderId: randomUUID(), expectedTotalCents: quote.totalCents, expectedVatRate: quote.vatRate })
		const before = api.calls.length
		const response = await api.post(body)
		assert.equal(response.status, allowed ? 200 : 422)
		if (!allowed) assert.equal((await response.json()).code, 'MINIMUM_ORDER')
		assert.equal(api.calls.length - before, allowed ? 1 : 0)
	}
})

test('German unit VAT rounding preserves the 9.99, 10.00 and 10.01 boundaries', async () => {
	for (const extraCents of [1, 2, 3]) {
		const overrides = { '@/src/data/products': { products: [
			{ id: 0, name: 'nails', price: 8.39, weightGrams: 30, inStock: true },
			{ id: 1, name: 'magnetic', price: 0.01, weightGrams: 1, inStock: true },
		] } }
		const api = harness({ overrides })
		const body = order()
		body.cart.items = [{ id: 0, quantity: 1 }, ...(extraCents ? [{ id: 1, quantity: extraCents }] : [])]
		const { calculateQuote } = loadModule('src/lib/checkout.ts', overrides)
		const quote = calculateQuote(body.cart, 'DE')
		assert.equal(quote.subtotalCents + quote.productVatCents, 998 + extraCents)
		body.expectedTotalCents = quote.totalCents
		const response = await api.post(body)
		assert.equal(response.status, extraCents > 1 ? 200 : 422)
		assert.equal(api.calls.length, extraCents > 1 ? 1 : 0)
	}
})

test('minimum recalculates after changing quantities, removing products and returning to a saved cart', async () => {
	const api = harness()
	const body = order()
	const { calculateQuote, getMinimumOrderShortfall } = loadModule('src/lib/checkout.ts')
	for (const quantity of [5, 6, 7, 5, 6]) {
		body.orderId = randomUUID()
		body.cart.items = [{ id: 6, variantId: 'a01-a12', quantity }]
		const quote = calculateQuote(body.cart, 'DE')
		assert.equal(getMinimumOrderShortfall(quote.subtotalCents + quote.productVatCents), quantity < 6 ? 125 : 0)
		Object.assign(body, { expectedTotalCents: quote.totalCents, expectedVatRate: quote.vatRate })
		assert.equal((await api.post(body)).status, quantity < 6 ? 422 : 200)
	}
	for (const withNails of [true, false]) {
		body.orderId = randomUUID()
		body.cart.items = [{ id: 6, variantId: 'a01-a12', quantity: 5 }, ...(withNails ? [{ id: 0, quantity: 1 }] : [])]
		body.expectedTotalCents = calculateQuote(body.cart, 'DE').totalCents
		assert.equal((await api.post(body)).status, withNails ? 200 : 422)
	}
	assert.equal(api.calls.length, 4)
})

const auditDestinations = [
	...Object.entries({ AT: 20, BE: 21, BG: 20, CY: 19, CZ: 21, DK: 25, EE: 24, GR: 24, ES: 21, FI: 25.5, FR: 20, HR: 25, HU: 27, IE: 23, IT: 22, LT: 21, LU: 17, LV: 21, MT: 18, NL: 21, PL: 23, PT: 23, RO: 21, SE: 25, SI: 22, SK: 23 })
		.map(([country, rate]) => [country, rate, [1199, 2049, 2549, 3149, 4849], true]),
	['DE', 19, [519, 769, 1049, 1899, 2399], false],
	['CH', 0, [1699, 2999, 3799, 5199, 6599], false],
	...['AL', 'AD', 'BA', 'ME', 'IS', 'XK', 'LI', 'MK', 'MD', 'NO', 'SM', 'RS', 'TR', 'UA', 'VA']
		.map(country => [country, 0, [1999, 3299, 4099, 5599, 7099], false]),
	['MC', 20, [1199, 2049, 2549, 3149, 4849], true],
	...['AE', 'QA', 'SA', 'KW', 'BH', 'OM', 'JP', 'KR', 'SG'].map(country => [country, 0, [2299, 4899, 6499, 10399, 14499], false]),
	['CA', 0, [2399, 5099, 8099, 14599, 21099], false],
	...['AU', 'NZ'].map(country => [country, 0, [2499, 5899, 9999, 17999, 26699], false]),
]

function roundFraction(numerator, denominator) {
	return Number((2n * BigInt(numerator) + BigInt(denominator)) / (2n * BigInt(denominator)))
}

test('calculation audit includes every supported destination', () => {
	const { VAT_RATES } = loadModule('src/lib/checkout.ts')
	assert.deepEqual(auditDestinations.map(([country]) => country).sort(), Object.keys(VAT_RATES).sort())
})

for (const [country, standardRate, prices, viesEligible] of auditDestinations) {
	test(`independent quote, email and PayPal calculation audit: ${country}`, async () => {
		let viesChecks = 0
		const prefix = country === 'GR' ? 'EL' : country === 'MC' ? 'FR' : country
		const api = harness({ fetch: async (url, options) => {
			assert.ok(viesEligible, `Unexpected VIES for ${country}`)
			assert.equal(url, 'https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number')
			const data = JSON.parse(options.body)
			assert.equal(data.countryCode, prefix)
			viesChecks++
			return Response.json({ ...data, valid: true })
		} })
		for (const [items, subtotalCents, totalWeightGrams, band] of [
			[[{ id: 0, quantity: 1 }], 357, 100, 0],
			[[{ id: 3, quantity: 2 }, { id: 5, quantity: 2 }], 10086, 2428, 1],
			[[{ id: 4, quantity: 1 }], 5000, 2370, 1],
			[[{ id: 4, quantity: 3 }], 15000, 7110, 2],
			[[{ id: 4, quantity: 8 }], 40000, 18960, 3],
			[[{ id: 4, quantity: 10 }], 50000, 23700, 4],
		]) {
			for (const mode of ['private', 'business', 'businessVatId']) {
				const vatRate = mode === 'businessVatId' && viesEligible ? 0 : standardRate
				const productVatCents = country === 'DE'
					? items.reduce((sum, item) => sum + [68, 124, 68, 760, 950, 198][item.id] * item.quantity, 0)
					: roundFraction(subtotalCents * (vatRate * 10), 1000)
				const shippingCents = country === 'DE' && subtotalCents + productVatCents >= 5000 ? 0 : prices[band]
				const shippingVatCents = shippingCents - roundFraction(shippingCents * 1000, 1000 + vatRate * 10)
				const expected = {
					totalWeightGrams, subtotalCents, productVatCents, shippingCents, shippingVatCents,
					discountCents: items.reduce((sum, item) => sum + [510, 931, 510, 7999, 9999, 1490][item.id] * item.quantity, 0) - subtotalCents,
					vatCents: productVatCents + shippingVatCents, vatRate,
					totalCents: subtotalCents + productVatCents + shippingCents,
				}
				const delivery = { country, isBusiness: mode !== 'private', vatId: mode === 'businessVatId' ? `${prefix}123456789` : '' }
				const body = order()
				body.cart.items = items
				Object.assign(body.customer, delivery, { companyName: delivery.isBusiness ? 'Test business' : '' })
				Object.assign(body, { expectedTotalCents: expected.totalCents, expectedVatRate: vatRate })
				const response = await api.quote({ cart: body.cart, delivery })
				assert.equal(response.status, 200, `${mode}, ${totalWeightGrams} g`)
				assert.deepEqual((await response.json()).quote, expected)
				const accepted = await api.post(body)
				if (subtotalCents + productVatCents < 1000) {
					assert.equal(accepted.status, 422)
					assert.equal((await accepted.json()).code, 'MINIMUM_ORDER')
					assert.equal(api.calls.length, 0)
					continue
				}
				assert.equal(accepted.status, 200)
				assert.equal((await accepted.json()).totalWithShipping, expected.totalCents / 100)
				const emails = api.calls.at(-1).emails
				for (const [index, email] of emails.entries()) {
					const emailLng = index === 0 ? 'de' : 'en'
					const labels = JSON.parse(readFileSync(path.join(root, `app/i18n/locales/${emailLng}/translations.json`), 'utf8')).checkout
					const money = cents => new Intl.NumberFormat(emailLng, { style: 'currency', currency: 'EUR' }).format(cents / 100)
					assert.ok(email.html.includes(`${labels.netProducts}: ${money(subtotalCents)}`))
					assert.ok(email.html.includes(`${labels.savings}: ${money(expected.discountCents)}`))
					assert.ok(email.html.includes(`${labels.productVat} (${vatRate}%): ${money(productVatCents)}`))
					assert.ok(email.html.includes(`${labels.grossShipping}: ${money(shippingCents)}`))
					assert.ok(email.html.includes(`${labels.includedVat} (${vatRate}%): ${money(expected.vatCents)}`))
					assert.ok(email.html.includes(money(expected.totalCents)))
				}
				const href = emails[1].html.match(/href="(https:\/\/www\.paypal\.com\/cgi-bin\/webscr\?[^"]+)"/)[1]
				const paypal = new URL(href.replaceAll('&amp;', '&'))
				assert.equal(paypal.searchParams.get('amount'), (expected.totalCents / 100).toFixed(2))
				assert.equal(paypal.searchParams.get('tax'), '0.00')
				assert.equal(paypal.searchParams.get('shipping'), '0.00')
			}
		}
		assert.equal(viesChecks, viesEligible ? 12 : 0)
		const callsBefore = api.calls.length
		const body = order()
		body.customer.country = country
		body.cart.items = [{ id: 4, quantity: 15 }]
		const blocked = await api.post(body)
		assert.equal(blocked.status, 422)
		assert.equal((await blocked.json()).code, 'WEIGHT_LIMIT')
		assert.equal(api.calls.length, callsBefore)
	})
}
