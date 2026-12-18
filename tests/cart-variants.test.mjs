import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))
const plain = value => JSON.parse(JSON.stringify(value))

function loadModule(relativePath, overrides = {}, globals = {}, cache = new Map()) {
	const filename = path.resolve(root, relativePath)
	if (cache.has(filename)) return cache.get(filename)
	const exports = {}
	cache.set(filename, exports)
	const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
	}).outputText
	vm.runInNewContext(`(function(require, exports) { ${compiled}\n })`, globals, { filename })(name => {
		if (Object.hasOwn(overrides, name)) return overrides[name]
		if (name.startsWith('@/')) {
			const target = path.join(root, name.slice(2))
			return loadModule(target + (path.extname(target) ? '' : existsSync(target + '.tsx') ? '.tsx' : '.ts'), overrides, globals, cache)
		}
		return require(name)
	}, exports)
	return exports
}

const { products } = loadModule('src/data/products.ts')
const { calculateQuote, cartSchema } = loadModule('src/lib/checkout.ts')
const stickers = products.filter(product => product.variants)

function harness(initial = []) {
	let stored = JSON.stringify({ state: { items: initial }, version: 0 })
	const sessionStorage = { getItem: () => stored, setItem: (_, value) => { stored = value } }
	const mount = () => loadModule('src/components/stores/CartStore.ts', {}, { sessionStorage }).useCartStore
	const store = mount()
	return { store, reload: mount, saved: () => JSON.parse(stored).state.items }
}

test('different numberings are separate, identical numberings merge and survive reload', () => {
	const { store, reload, saved } = harness()
	assert.equal(store.getState().addItem(stickers[0], 2, 'a01-a12'), true)
	assert.equal(store.getState().addItem(stickers[0], 3, 'b01-b12'), true)
	assert.equal(store.getState().addItem(stickers[0], 4, 'a01-a12'), true)
	assert.deepEqual(plain(store.getState().items.map(({ id, variantId, quantity }) => ({ id, variantId, quantity }))), [
		{ id: 6, variantId: 'a01-a12', quantity: 6 }, { id: 6, variantId: 'b01-b12', quantity: 3 },
	])
	assert.deepEqual(plain(reload().getState().items), saved())
})

test('quantity changes and removal affect only the targeted variant', () => {
	const { store } = harness()
	store.getState().addItem(stickers[0], 2, 'a01-a12')
	store.getState().addItem(stickers[0], 3, 'b01-b12')
	store.getState().increase(6, 'a01-a12')
	store.getState().decrease(6, 'b01-b12')
	assert.deepEqual(Array.from(store.getState().items, item => item.quantity), [3, 2])
	store.getState().remove(6, 'a01-a12')
	assert.equal(store.getState().items.length, 1)
	assert.equal(store.getState().items[0].variantId, 'b01-b12')
})

test('changing numbering updates a line or merges quantities with an existing range', () => {
	const { store } = harness()
	store.getState().addItem(stickers[0], 2, 'a01-a12')
	store.getState().addItem(stickers[0], 3, 'b01-b12')
	assert.equal(store.getState().setVariant(6, 'a01-a12', 'c01-c12'), true)
	assert.equal(store.getState().items[0].variantId, 'c01-c12')
	assert.equal(store.getState().setVariant(6, 'c01-c12', 'b01-b12'), true)
	assert.equal(store.getState().items.length, 1)
	assert.equal(store.getState().items[0].quantity, 5)
	assert.equal(store.getState().items[0].variantId, 'b01-b12')
})

test('old ordinary carts stay usable without migration and variant imports can be completed', () => {
	const { store, reload } = harness([{ id: 0, name: 'nails', quantity: 2 }])
	store.getState().addItem(products[0], 1)
	assert.equal(store.getState().items[0].quantity, 3)
	store.getState().replaceItems([{ id: 6, name: 'stickersDisplay', quantity: 4 }])
	assert.equal(reload().getState().items[0].variantId, undefined)
	assert.equal(store.getState().setVariant(6, undefined, 's01-s12'), true)
	assert.equal(reload().getState().items[0].variantId, 's01-s12')
	assert.equal(store.getState().setVariant(6, 's01-s12', ''), true)
	assert.equal(reload().getState().items[0].variantId, undefined)
})

test('store rejects absent, foreign, unknown or unavailable variants and invalid quantities', () => {
	const { store } = harness()
	for (const variant of [undefined, 'not-a-variant', 'a01-a15']) assert.equal(store.getState().addItem(stickers[0], 1, variant), false)
	assert.equal(store.getState().addItem(products[0], 1, 'a01-a12'), false)
	for (const quantity of [0, -1, 0.1, 10001, NaN, Infinity]) assert.equal(store.getState().addItem(stickers[0], quantity, 'a01-a12'), false)
	assert.equal(store.getState().addItem({ ...stickers[0], inStock: false }, 1, 'a01-a12'), false)
	assert.equal(store.getState().addItem({ ...stickers[0], variants: stickers[0].variants.map(variant => ({ ...variant, inStock: false })) }, 1, 'a01-a12'), false)
	assert.equal(store.getState().items.length, 0)
})

test('adding or merging cannot exceed 10000 units per line or lose existing items', () => {
	const { store } = harness()
	store.getState().addItem(stickers[0], 9999, 'a01-a12')
	store.getState().addItem(stickers[0], 2, 'b01-b12')
	const before = plain(store.getState().items)
	assert.equal(store.getState().addItem(stickers[0], 2, 'a01-a12'), false)
	assert.equal(store.getState().setVariant(6, 'b01-b12', 'a01-a12'), false)
	assert.deepEqual(plain(store.getState().items), before)
	store.getState().increase(6, 'a01-a12')
	store.getState().increase(6, 'a01-a12')
	assert.equal(store.getState().items[0].quantity, 10000)
})

test('all 35 variants use 30% sticker discounts with catalog VAT and weight', () => {
	for (const product of stickers) for (const variant of product.variants) {
		const cart = { items: [{ id: product.id, quantity: 3, variantId: variant.id }] }
		const quote = calculateQuote(cart, 'DE')
		assert.equal(quote.totalWeightGrams, 15)
		assert.equal(quote.subtotalCents, (product.id === 6 ? 147 : 188) * 3)
		assert.equal(quote.discountCents, (product.id === 6 ? 63 : 81) * 3)
		assert.equal(quote.subtotalCents + quote.productVatCents, (product.id === 6 ? 175 : 224) * 3)
		assert.equal(calculateQuote(cart, 'PL').vatRate, 23)
		assert.equal(calculateQuote(cart, 'QA').vatRate, 0)
	}
})

test('a cart can contain every approved variant while duplicates and forged fields are rejected', () => {
	const items = products.flatMap(product => product.variants
		? product.variants.map(variant => ({ id: product.id, variantId: variant.id, quantity: 1 }))
		: [{ id: product.id, quantity: 1 }])
	assert.equal(items.length, 41)
	assert.equal(cartSchema.safeParse({ items }).success, true)
	assert.ok(calculateQuote({ items }, 'DE').totalCents > 0)
	assert.equal(cartSchema.safeParse({ items: [items[6], items[6]] }).success, false)
	for (const extra of [{ sku: 'fake' }, { price: 0.01 }, { discount: 99 }, { variantId: '<script>' }]) {
		assert.equal(cartSchema.safeParse({ items: [{ id: 6, variantId: 'a01-a12', quantity: 1, ...extra }] }).success, false)
	}
})

for (const [item, code] of [
	[{ id: 6, quantity: 1 }, 'VARIANT_REQUIRED'],
	[{ id: 6, quantity: 1, variantId: 'a01-a15' }, 'INVALID_VARIANT'],
	[{ id: 7, quantity: 1, variantId: 's01-s12' }, 'INVALID_VARIANT'],
	[{ id: 0, quantity: 1, variantId: 'a01-a12' }, 'INVALID_VARIANT'],
]) test(`checkout rejects ${JSON.stringify(item)} as ${code}`, () => {
	assert.throws(() => calculateQuote({ items: [item] }, 'DE'), error => error.code === code)
})

test('server rejects unavailable products and unavailable variants', () => {
	for (const unavailable of ['product', 'variant']) {
		const catalog = products.map(product => product.id !== 6 ? product : {
			...product, inStock: unavailable !== 'product',
			variants: product.variants.map(variant => ({ ...variant, inStock: unavailable !== 'variant' })),
		})
		const { calculateQuote: quote } = loadModule('src/lib/checkout.ts', { '@/src/data/products': { products: catalog } })
		assert.throws(() => quote({ items: [{ id: 6, variantId: 'a01-a12', quantity: 1 }] }, 'DE'), error => error.code === 'UNAVAILABLE_PRODUCT')
	}
})
