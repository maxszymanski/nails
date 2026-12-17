import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const copy = lng =>
	JSON.parse(readFileSync(new URL(`../app/i18n/locales/${lng}/translations.json`, import.meta.url), 'utf8'))

test('English product copy consistently names the product IND Display Bar', () => {
	const translations = copy('en')
	const text = JSON.stringify(translations)
	assert.equal(translations.products.products.display, 'IND Display Bar')
	assert.doesNotMatch(text, /\bdisplaybar\b|\bdisplay (?:strip|rail)s?\b/i)
	for (const match of text.matchAll(/\bIND (?:plastic )?display bars?\b/gi)) {
		assert.equal(match[0], 'IND Display Bar')
	}
})

for (const lng of ['pl', 'en', 'de']) {
	test(`standalone nail tips exclude stickers while display sets keep them in ${lng}`, () => {
		const { includes } = copy(lng).products
		for (const [product, quantity] of [
			['nails', 12],
			['transparent', 12],
			['magnetic', 10],
		]) {
			assert.equal(includes[product].length, 1)
			assert.ok(includes[product][0].startsWith(`${quantity} `))
			assert.doesNotMatch(includes[product][0], /naklej|sticker|aufkleber/i)
		}
		for (const [product, quantity] of [
			['display', 24],
			['frame', 60],
			['cabinet', 60],
		]) {
			assert.ok(
				includes[product].some(
					item => item.startsWith(`${quantity} `) && /naklej|sticker|aufkleber/i.test(item),
				),
			)
		}
	})
}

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
