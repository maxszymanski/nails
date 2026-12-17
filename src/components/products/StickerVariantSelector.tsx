'use client'

import { useId } from 'react'
import { useT } from '@/app/i18n/client'
import { variantLabel, type ProductVariant } from '@/src/data/products'

export default function StickerVariantSelector({ variants, value, onChange }: {
	variants: ProductVariant[]
	value?: string
	onChange: (variantId: string) => void
}) {
	const { t } = useT('translations')
	const id = useId()
	const selected = variants.find(variant => variant.id === value && variant.inStock)
	const range = selected ? variantLabel(selected) : ''

	return (
		<div className="flex flex-col gap-2 mb-4">
			<label htmlFor={id}>{t('products.numbering.label')}</label>
			<select
				id={id}
				value={selected?.id || ''}
				aria-describedby={`${id}-status`}
				onChange={event => onChange(variants.find(variant => variant.id === event.target.value && variant.inStock)?.id || '')}
				className="w-full min-w-0 border border-grayscale-200 rounded-lg px-3 py-3 bg-white">
				<option value="">{t('products.numbering.placeholder')}</option>
				{variants.map(variant => (
					<option key={variant.id} value={variant.id} disabled={!variant.inStock}>
						{variantLabel(variant)}
					</option>
				))}
			</select>
			<p id={`${id}-status`} role="status" aria-live="polite" aria-atomic="true" className="text-sm leading-5 text-grayscale-500">
				{selected ? t('products.numbering.selected', { range, total: (selected.end - selected.start + 1) * 2 }) : t('products.numbering.empty')}
			</p>
		</div>
	)
}
