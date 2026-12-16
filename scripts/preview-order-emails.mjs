import assert from 'node:assert/strict'
import { randomUUID, webcrypto } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import vm from 'node:vm'
import ts from 'typescript'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)

export async function createOrderEmailPreviews() {
	const messages = []
	const cache = new Map()
	const env = {
		RESEND_API_KEY: 're_preview_only',
		ORDER_FROM_EMAIL: 'IWON Preview <shop@example.invalid>',
		ORDER_OWNER_EMAIL: 'owner@example.invalid',
		PAYMENT_RECIPIENT: 'PREVIEW - Test recipient',
		PAYMENT_IBAN: 'PREVIEW - NOT A REAL BANK ACCOUNT',
		PAYMENT_BIC: 'PREVIEW ONLY',
		PAYPAL_EMAIL: 'paypal@example.invalid',
	}
	class Resend {
		batch = {
			send: async emails => {
				messages.push(...emails)
				return { data: { data: emails.map((_, index) => ({ id: `preview-${index}` })) }, error: null }
			},
		}
	}

	// Evaluate the actual route with fake configuration; no SDK or network access is allowed.
	function loadModule(relativePath) {
		const filename = path.join(root, relativePath)
		if (cache.has(filename)) return cache.get(filename)
		if (filename.endsWith('.json')) return JSON.parse(readFileSync(filename, 'utf8'))
		const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
			compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
		}).outputText
		const exports = {}
		cache.set(filename, exports)
		const localRequire = name => {
			if (name === 'resend') return { Resend }
			if (name === 'zod') return require(name)
			if (name.startsWith('@/')) return loadModule(name.slice(2) + (path.extname(name) ? '' : '.ts'))
			throw new Error(`Dependency not allowed in email preview: ${name}`)
		}
		const execute = vm.runInNewContext(`(function(require, exports, process) { ${compiled}\n })`, {
			Request, Response, URL, URLSearchParams, TextEncoder, AbortSignal, crypto: webcrypto,
			fetch: () => { throw new Error('Network access is disabled in email previews') },
		}, { filename })
		execute(localRequire, exports, { env })
		return exports
	}

	const { POST } = loadModule('app/api/order/route.ts')
	const { calculateQuote } = loadModule('src/lib/checkout.ts')
	const cart = { items: [
		{ id: 0, quantity: 2 },
		{ id: 6, quantity: 2, variantId: 'a01-a12' },
		{ id: 6, quantity: 1, variantId: 'b01-b12' },
		{ id: 7, quantity: 1, variantId: 'd16-d30' },
	] }
	const quote = calculateQuote(cart, 'DE')
	const orderId = randomUUID()
	const previews = []
	for (const lng of ['de', 'pl', 'en']) {
		const response = await POST(new Request('http://localhost/api/order', {
			method: 'POST', headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				orderId, createdAt: new Date().toISOString(), lng,
				expectedTotalCents: quote.totalCents, expectedVatRate: quote.vatRate, cart,
				customer: {
					country: 'DE', isBusiness: false, vatId: '', companyName: '',
					firstName: 'Anna', lastName: 'Testowa', address: 'Musterstrasse 12',
					zipCode: '10115', city: 'Berlin', email: 'customer@example.invalid',
					instagram: '@preview', message: 'PREVIEW - przykładowe zamówienie.', terms: true,
				},
			}),
		}))
		assert.equal(response.status, 200, `Preview failed: ${await response.text()}`)
		const [owner, customer] = messages.splice(0)
		assert.ok(owner?.html && customer?.html, 'Both email templates must be generated')
		if (lng === 'de') previews.push({ filename: 'owner-de.html', lng: 'de', ...owner })
		previews.push({ filename: `customer-${lng}.html`, lng, ...customer })
	}
	return previews
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
	const output = path.join(root, '.next/email-previews')
	mkdirSync(output, { recursive: true })
	for (const preview of await createOrderEmailPreviews()) {
		const title = preview.subject.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
		const html = `<!doctype html><html lang="${preview.lng}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head><body style="margin:0">${preview.html}</body></html>`
		const filename = path.join(output, preview.filename)
		writeFileSync(filename, html, 'utf8')
		console.log(`${preview.subject}\n${filename}\n`)
	}
	console.log('Local HTML previews only. No emails sent. Payment and customer data are fictional.')
}
