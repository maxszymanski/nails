import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const copy = lng => JSON.parse(readFileSync(new URL(`../app/i18n/locales/${lng}/translations.json`, import.meta.url), 'utf8'))

for (const [lng, expected] of [
	['pl', '30 paznokci magnetycznych (naturalny kolor)'],
	['en', '30 magnetic nail tips (natural color)'],
]) {
	test(`frame and cabinet sets explicitly include magnetic nail tips in ${lng}`, () => {
		const translations = copy(lng)
		for (const product of ['frame', 'cabinet']) {
			assert.ok(translations.products.includes[product].includes(expected))
		}
	})
}

test('Polish translations never describe nail tips as hardware nails', () => {
	assert.doesNotMatch(JSON.stringify(copy('pl')), /gwo[źżzó]|gwó/i)
})

test('English set contents, dimensions and FAQ explicitly refer to nail tips', () => {
	const translations = copy('en')
	const text = JSON.stringify({
		includes: translations.products.includes,
		dimensions: translations.products.dimensions,
		faq: translations.faqItems,
	})
	assert.doesNotMatch(text, /\bmagnetic nails?\b(?! tips?\b)|\badditional nails\b/i)
	assert.match(text, /magnetic nail tips/i)
})
