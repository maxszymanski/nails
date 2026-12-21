import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import i18next from 'i18next'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))

async function renderOrderForm(lng, isSubmitting = false, items = [{ id: 0, quantity: 1 }], quote, country = 'DE') {
	const translations = JSON.parse(readFileSync(path.join(root, `app/i18n/locales/${lng}/translations.json`), 'utf8'))
	const i18n = i18next.createInstance()
	await i18n.init({ lng, fallbackLng: false, defaultNS: 'translations', resources: { [lng]: { translations } } })
	let resolver
	function loadModule(relativePath) {
		const filename = path.join(root, relativePath)
		const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
			compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
		}).outputText
		const exports = {}
		const localRequire = name => {
			if (name === 'react' && quote) return {
				...require(name),
				useState: initial => require(name).useState(initial === null ? {
					key: `0:${JSON.stringify({ cart: { items }, delivery: { country, isBusiness: false, vatId: '' } })}`,
					country, quote,
				} : initial),
			}
			if (name === '@/app/i18n/client') return { useT: () => ({ t: i18n.getFixedT(lng, 'translations'), i18n }) }
			if (name === 'next/navigation') return { usePathname: () => `/${lng}/produkte/fingernagel` }
			if (name === 'next/link') return { __esModule: true, default: 'a' }
			if (name === '../stores/CartStore') return { useCartStore: selector => selector({ clearCart() {} }) }
			if (name === 'react-hook-form') return { ...require(name), useForm: options => {
				resolver = options.resolver
				return require(name).useForm({ ...options, defaultValues: { ...options.defaultValues, country } })
			} }
			if (name.startsWith('@/') || name.startsWith('.')) {
				const target = name.startsWith('@/') ? path.join(root, name.slice(2)) : path.resolve(path.dirname(filename), name)
				return loadModule(path.relative(root, target + (existsSync(target + '.tsx') ? '.tsx' : '.ts')))
			}
			return require(name)
		}
		vm.runInNewContext(`(function(require, exports) { ${compiled}\n })`, {}, { filename })(localRequire, exports)
		return exports
	}
	const OrderForm = loadModule('src/components/ui/OrderForm.tsx').default
	const html = renderToStaticMarkup(createElement(OrderForm, {
		cartInformation: { items }, isSubmitting, setIsSubmitting() {}, setStep() {},
	}))
	return { html, translations, resolver }
}

for (const lng of ['pl', 'en', 'de']) {
	test(`new shipping destinations are localized and US checkout requires email in ${lng}`, async () => {
		const { html } = await renderOrderForm(lng)
		const select = html.match(/<select\b[^>]*id="country".*?<\/select>/s)?.[0]
		assert.ok(select)
		const names = new Intl.DisplayNames([lng], { type: 'region' })
		for (const country of ['AE', 'QA', 'SA', 'KW', 'BH', 'OM', 'CA', 'AU', 'NZ', 'JP', 'KR', 'SG', 'US']) {
			assert.ok(select.includes(`value="${country}"`))
			assert.ok(select.includes(names.of(country)))
		}
		const us = await renderOrderForm(lng, false, undefined, undefined, 'US')
		assert.ok(us.html.includes(us.translations.checkout.errors.US_MANUAL_QUOTE))
		assert.ok(us.html.includes('mailto:Iwon@iwonnaildisplay.de'))
		assert.doesNotMatch(us.html, /<button\b[^>]*type="submit"/)
		assert.doesNotMatch(us.html, /id="vatId"/)
	})

	test(`minimum notice and submit button follow the quoted products, excluding shipping in ${lng}`, async () => {
		for (const gross of [999, 1000, 1001]) {
			const { html, translations } = await renderOrderForm(lng, false, undefined, {
				subtotalCents: gross - 200, productVatCents: 200, shippingCents: 519,
				shippingVatCents: 83, vatCents: 283, vatRate: 19, discountCents: 500,
				totalWeightGrams: 30, totalCents: gross + 519,
			})
			const button = html.match(/<button\b[^>]*type="submit"[^>]*>/)?.[0]
			assert.ok(button)
			assert.ok(button.includes('disabled:bg-grayscale-200'))
			assert.ok(button.includes('disabled:text-grayscale-500'))
			assert.ok(button.includes('disabled:hover:bg-grayscale-200'))
			assert.ok(button.includes('disabled:cursor-not-allowed'))
			assert.equal(button.includes('disabled=""'), gross < 1000)
			assert.equal(button.includes('aria-describedby='), gross < 1000)
			assert.equal(html.includes(translations.checkout.minimumShortfall.split('{{remaining}}')[0]), gross < 1000)
			if (gross < 1000) {
				const money = cents => new Intl.NumberFormat(lng, { style: 'currency', currency: 'EUR' }).format(cents / 100)
				assert.ok(html.includes(money(1)))
				assert.ok(html.includes(money(1000)))
			}
		}
	})

	test(`sticker variants do not add a product list to the order form in ${lng}`, async () => {
		const ordinary = await renderOrderForm(lng)
		const stickers = await renderOrderForm(lng, false, [
			{ id: 6, quantity: 2, variantId: 'a01-a12' },
			{ id: 7, quantity: 1, variantId: 'd16-d30' },
		])
		assert.equal(stickers.html, ordinary.html)
	})

	test(`order consent links all three localized documents and remains required in ${lng}`, async () => {
		const { html, translations } = await renderOrderForm(lng)
		assert.equal(typeof translations.cart.orderConsent, 'string')
		const label = html.match(/<label[^>]*for="terms"[^>]*>(.*?)<\/label>/s)?.[1]
		assert.ok(label)
		assert.match(label, /type="checkbox"[^>]*required=""/)
		assert.doesNotMatch(label, /checked=""/)
		const links = Array.from(label.matchAll(/<a\b([^>]*)>(.*?)<\/a>/gs))
		assert.equal(links.length, 3)
		for (const [index, route] of ['agb', 'datenschutz', 'versand-zahlung'].entries()) {
			assert.ok(links[index][1].includes(`href="/${lng}/${route}"`))
			assert.ok(links[index][1].includes('target="_blank"'))
			assert.ok(links[index][1].includes('rel="noopener noreferrer"'))
			assert.ok(links[index][2].length > 0)
		}
		const submitting = await renderOrderForm(lng, true)
		assert.match(submitting.html, /id="terms"[^>]*disabled=""/)
	})

	test(`order consent validation rejects missing acceptance with the localized message in ${lng}`, async () => {
		const { resolver, translations } = await renderOrderForm(lng)
		const values = {
			country: 'DE', isBusiness: false, companyName: '', vatId: '', firstName: 'Anna', lastName: 'Testowa',
			address: 'Teststrasse 12', zipCode: '40699', city: 'Erkrath', email: 'qa@example.invalid', terms: false,
		}
		const options = { criteriaMode: 'firstError', fields: {}, shouldUseNativeValidation: false }
		const invalid = await resolver(values, undefined, options)
		assert.equal(invalid.errors.terms.message, translations.validation.termsRequired)
		const valid = await resolver({ ...values, terms: true }, undefined, options)
		assert.deepEqual(valid.errors, {})
	})
}
