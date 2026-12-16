import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))

function loadModule(relativePath, mocks = {}) {
	const filename = path.join(root, relativePath)
	const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
	}).outputText
	const exports = {}
	vm.runInNewContext(`(function(require, exports) { ${compiled}\n })`, {}, { filename })(name => mocks[name] || require(name), exports)
	return exports
}

const productModule = loadModule('src/data/products.ts')
const { products } = productModule
const stickers = products.filter(product => product.variants)

function mountSelector(lng, variants) {
	let selectedId = ''
	const copy = JSON.parse(readFileSync(path.join(root, `app/i18n/locales/${lng}/translations.json`), 'utf8'))
	const t = (key, values = {}) => {
		const value = key.split('.').reduce((copy, part) => copy?.[part], copy)
		assert.equal(typeof value, 'string', `Missing translation: ${lng}/${key}`)
		return value.replace(/\{\{(\w+)\}\}/g, (_, key) => String(values[key]))
	}
	const { default: Selector } = loadModule('src/components/products/StickerVariantSelector.tsx', {
		react: { ...React, useId: () => 'sticker-selector' },
		'@/app/i18n/client': { useT: () => ({ t }) },
		'@/src/data/products': productModule,
	})
	return { render: () => Selector({ variants, value: selectedId, onChange: value => { selectedId = value } }), t }
}

function elements(tree, type) {
	const found = []
	function visit(element) {
		if (!React.isValidElement(element)) return
		if (element.type === type) found.push(element)
		React.Children.forEach(element.props.children, visit)
	}
	visit(tree)
	return found
}

for (const lng of ['de', 'pl', 'en']) {
	test(`sticker selectors start empty with an accessible label and no purchase action (${lng})`, () => {
		for (const product of stickers) {
			const { render, t } = mountSelector(lng, product.variants)
			const tree = render()
			const select = elements(tree, 'select')[0]
			assert.equal(select.props.value, '')
			assert.equal(elements(tree, 'label')[0].props.htmlFor, select.props.id)
			assert.ok(select.props['aria-describedby'])
			const options = elements(tree, 'option')
			assert.equal(options.length, product.variants.length + 1)
			assert.equal(options[0].props.value, '')
			assert.equal(options[0].props.children, t('products.numbering.placeholder'))
			assert.equal(elements(tree, 'ul').length, 0)
			assert.equal(elements(tree, 'h2').length, 0)
			assert.ok(renderToStaticMarkup(tree).includes(t('products.numbering.empty')))
			assert.equal(elements(tree, 'button').length, 0)
			assert.equal(elements(tree, 'a').length, 0)
		}
	})

	test(`every approved range announces its numbering and sticker count without a preview table (${lng})`, () => {
		for (const product of stickers) {
			const { render, t } = mountSelector(lng, product.variants)
			for (const variant of product.variants) {
				elements(render(), 'select')[0].props.onChange({ target: { value: variant.id } })
				const tree = render()
				assert.equal(elements(tree, 'select')[0].props.value, variant.id)
				assert.equal(elements(tree, 'ul').length, 0)
				assert.equal(elements(tree, 'h2').length, 0)
				const range = `${variant.series}${String(variant.start).padStart(2, '0')}–${variant.series}${String(variant.end).padStart(2, '0')}`
				const status = elements(tree, 'p').find(element => element.props.role === 'status')
				assert.equal(status.props['aria-live'], 'polite')
				assert.equal(status.props.children, t('products.numbering.selected', { range, total: product.id === 6 ? 24 : 30 }))
				assert.ok(!renderToStaticMarkup(tree).includes('undefined'))
			}
		}
	})

	test(`clearing a numbering selection resets its summary (${lng})`, () => {
		const { render, t } = mountSelector(lng, stickers[0].variants)
		elements(render(), 'select')[0].props.onChange({ target: { value: 'b01-b12' } })
		assert.ok(renderToStaticMarkup(render()).includes('B12'))
		elements(render(), 'select')[0].props.onChange({ target: { value: '' } })
		assert.equal(elements(render(), 'select')[0].props.value, '')
		assert.ok(renderToStaticMarkup(render()).includes(t('products.numbering.empty')))
	})

	test(`unknown and unavailable numbering cannot become the selected variant (${lng})`, () => {
		const variants = stickers[0].variants.map((variant, index) => ({ ...variant, inStock: index !== 0 }))
		const { render, t } = mountSelector(lng, variants)
		assert.equal(elements(render(), 'option')[1].props.disabled, true)
		for (const value of ['not-a-range', 'a01-a12', 'a01-a15']) {
			elements(render(), 'select')[0].props.onChange({ target: { value } })
			assert.equal(elements(render(), 'select')[0].props.value, '')
			assert.ok(renderToStaticMarkup(render()).includes(t('products.numbering.empty')))
		}
	})
}
