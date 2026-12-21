import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))

function loadModule(relativePath, translations, overrides = {}) {
	const filename = path.join(root, relativePath)
	const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
	}).outputText
	const exports = {}
	const localRequire = name => {
		if (Object.hasOwn(overrides, name)) return overrides[name]
		if (name === '@/app/i18n') return {
			getT: async () => ({ t: (key, options) => {
				const value = key.split('.').reduce((copy, part) => copy?.[part], translations)
				if (options?.returnObjects) assert.ok(Array.isArray(value))
				else assert.equal(typeof value, 'string', `Missing translation: ${key}`)
				return typeof value === 'string' ? value.replace(/\{\{(\w+)\}\}/g, (_, key) => String(options?.[key] ?? '{{' + key + '}}')) : value
			} }),
		}
		if (name.startsWith('@/')) return loadModule(`${name.slice(2)}${name.endsWith('/Pill') ? '.tsx' : '.ts'}`, translations, overrides)
		if (name.startsWith('./')) return loadModule(path.relative(root, path.resolve(path.dirname(filename), name + '.tsx')), translations, overrides)
		return require(name)
	}
	vm.runInNewContext(`(function(require, exports) { ${compiled}\n })`, { URL }, { filename })(localRequire, exports)
	return exports
}

const german = JSON.parse(readFileSync(path.join(root, 'app/i18n/locales/de/translations.json'), 'utf8')).shippingPayment
const markup = value => renderToStaticMarkup(value)
const countries = new Map([[1, ['DE']], [2, ['PL', 'MC']], [3, ['CH']], [4, ['NO']], [5, ['AE', 'QA', 'SA', 'KW', 'BH', 'OM', 'JP', 'KR', 'SG']], [6, ['CA']], [7, ['AU', 'NZ']]])

for (const lng of ['de', 'en', 'pl']) {
	test('shipping tables and FAQ use the approved branch tariffs in ' + lng, () => {
		const translations = JSON.parse(readFileSync(path.join(root, 'app/i18n/locales/' + lng + '/translations.json'), 'utf8'))
		const expected = [
			[519, 769, 1049, 1899, 2399],
			[1199, 2049, 2549, 3149, 4849],
			[1699, 2999, 3799, 5199, 6599],
			[1999, 3299, 4099, 5599, 7099],
			[2299, 4899, 6499, 10399, 14499],
			[2399, 5099, 8099, 14599, 21099],
			[2499, 5899, 9999, 17999, 26699],
		]
		const rates = translations.shippingPayment.sections.flatMap(section => section.blocks.filter(block => block.type === 'rates'))
		assert.deepEqual(rates.map(block => block.rows.map(row => row.cents)), expected)
		for (const block of rates) assert.deepEqual(block.rows.map(row => row.weight), [2, 5, 10, 20, 30])
		const faq = translations.faqItems.find(item => item.answer.includes('266,99') || item.answer.includes('266.99'))
		assert.ok(faq)
		const prices = faq.answer.match(/\d+[,.]\d{2}/g).map(value => Math.round(Number(value.replace(',', '.')) * 100))
		assert.deepEqual(prices, expected.flat())
	})

	test('FAQ explains the same minimum without changing existing answers in ' + lng, async () => {
		const translations = JSON.parse(readFileSync(path.join(root, 'app/i18n/locales/' + lng + '/translations.json'), 'utf8'))
		const { MINIMUM_ORDER_CENTS } = loadModule('src/lib/checkout.ts', translations)
		const faq = loadModule('src/components/ui/FaqSection.tsx', translations)
		const html = markup(await faq.default())
		const minimum = `${(MINIMUM_ORDER_CENTS / 100).toFixed(2).replace('.', ',')} EUR`
		assert.ok(html.includes(markup(translations.checkout.minimumFaqTitle)))
		assert.ok(html.includes(markup(translations.checkout.minimumPolicy.replace('{{minimum}}', minimum))))
		for (const item of translations.faqItems) {
			assert.ok(html.includes(markup(item.title)))
			assert.ok(html.includes(markup(item.answer)))
		}
		assert.doesNotMatch(html, /\{\{minimum\}\}/)
	})

	test('shipping page renders all sections, accessible tables and checkout-matched prices in ' + lng, async () => {
		const translations = JSON.parse(readFileSync(path.join(root, 'app/i18n/locales/' + lng + '/translations.json'), 'utf8'))
		const copy = translations.shippingPayment
		const page = loadModule('app/[lng]/versand-zahlung/page.tsx', translations)
		const { company } = loadModule('src/data/company.ts', translations)
		const { products } = loadModule('src/data/products.ts', translations)
		const { calculateQuote } = loadModule('src/lib/checkout.ts', translations)
		const { MINIMUM_ORDER_CENTS } = loadModule('src/lib/checkout.ts', translations)
		const params = Promise.resolve({ lng })
		const html = markup(await page.default({ params }))
		assert.ok(html.includes(markup(translations.checkout.minimumPolicy.replace('{{minimum}}', new Intl.NumberFormat(lng, { style: 'currency', currency: 'EUR' }).format(MINIMUM_ORDER_CENTS / 100)))))
		assert.doesNotMatch(html, /\{\{minimum\}\}/)
		assert.equal(copy.sections.length, 15)
		assert.equal((html.match(/<h1\b/g) || []).length, 1)
		assert.equal((html.match(/<h2 class="text-\[32px\] leading-10"/g) || []).length, 15)
		assert.equal((html.match(/<h3 class="text-xl leading-8 pt-10"/g) || []).length, 1)
		assert.equal((html.match(/<table\b/g) || []).length, 7)
		assert.equal((html.match(/<caption class="sr-only"/g) || []).length, 7)
		assert.equal((html.match(/scope="col"/g) || []).length, 14)
		assert.equal((html.match(/scope="row"/g) || []).length, 35)
		assert.doesNotMatch(JSON.stringify(copy), /\[(?:ZU |DO |TO BE )/)
		for (const [index, section] of copy.sections.entries()) {
			assert.ok(section.title.startsWith((index + 1) + '. '))
			assert.ok(html.includes(markup(section.title)))
			assert.deepEqual(section.blocks.map(block => block.type), german.sections[index].blocks.map(block => block.type))
			for (const block of section.blocks) {
				if (block.text) {
					if (Array.isArray(block.text)) {
						for (const part of block.text) {
							assert.ok(html.includes(typeof part === 'string' ? markup(part) : '<strong>' + markup(part.strong) + '</strong>'))
						}
					} else assert.ok(html.includes(markup(block.text)))
				}
				if (block.type === 'rates') {
					assert.deepEqual(block.rows, german.sections[index].blocks.find(item => item.type === 'rates').rows)
					for (const row of block.rows) {
						const quantity = Math.floor(row.weight * 1000 / products[0].weightGrams)
						const cart = { items: [{ id: products[0].id, quantity }] }
						const quote = index === 1
							? loadModule('src/lib/checkout.ts', translations, {
								'@/src/data/products': { products: [{ id: 0, price: 10, weightGrams: row.weight * 1000, inStock: true }] },
							}).calculateQuote({ items: [{ id: 0, quantity: 1 }] }, 'DE')
							: calculateQuote(cart, countries.get(index)[0])
						assert.equal(quote.shippingCents, row.cents)
						for (const country of countries.get(index).slice(1)) assert.equal(calculateQuote(cart, country).shippingCents, row.cents)
						assert.ok(html.includes(markup(new Intl.NumberFormat(lng, { style: 'currency', currency: 'EUR' }).format(row.cents / 100))))
						assert.ok(html.includes(copy.upTo.replace('{{weight}}', String(row.weight))))
					}
				}
				if (block.type === 'list') for (const item of block.items) assert.ok(html.includes(markup(item)))
				if (block.bold) assert.ok(html.includes('<strong>' + markup(block.text) + '</strong>'))
				if (block.italic) assert.ok(html.includes('<em>' + markup(block.text) + '</em>'))
			}
		}
		for (const value of [company.owner, company.street, company.postalCode, company.city, company.email]) assert.ok(html.includes(value))
		for (const href of [company.phoneHref, 'mailto:' + company.email]) assert.ok(html.includes('href="' + href + '"'))
		const metadata = await page.generateMetadata({ params }, Promise.resolve({}))
		assert.equal(metadata.alternates.canonical, 'https://www.iwonnaildisplay.de/' + lng + '/versand-zahlung')
		for (const language of ['de', 'en', 'pl']) {
			assert.equal(metadata.alternates.languages[language], 'https://www.iwonnaildisplay.de/' + language + '/versand-zahlung')
		}
	})
}
