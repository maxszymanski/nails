import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createOrderEmailPreviews } from '../scripts/preview-order-emails.mjs'

test('local previews render real customer and owner emails with sticker variants and fake payment data', async () => {
	const previews = await createOrderEmailPreviews()
	assert.deepEqual(previews.map(preview => preview.filename), [
		'owner-de.html', 'customer-de.html', 'customer-pl.html', 'customer-en.html',
	])
	const subjects = ['Neue Bestellung', 'Deine Bestellung', 'Twoje zam\u00f3wienie', 'Your order']
	for (const [index, preview] of previews.entries()) {
		assert.ok(preview.subject.startsWith(subjects[index]))
		assert.match(preview.subject, /IND-\d{10}/)
		assert.match(preview.to, /@example\.invalid$/)
		for (const numbering of ['A01\u2013A12', 'B01\u2013B12', 'D16\u2013D30']) {
			assert.ok(preview.html.includes(numbering))
		}
		assert.ok(!preview.html.includes('SKU:'))
		assert.ok(!preview.html.includes('ind-stickers-'))
		if (index === 0) assert.ok(preview.html.includes('Anna Testowa'))
		if (index > 0) assert.ok(preview.html.includes('PREVIEW - NOT A REAL BANK ACCOUNT'))
	}
	const source = readFileSync(new URL('../scripts/preview-order-emails.mjs', import.meta.url), 'utf8')
	assert.ok(!source.includes('process.env'))
	assert.ok(!source.includes("require('resend')"))
	assert.ok(source.includes('Network access is disabled in email previews'))
})
