import { getT } from '@/app/i18n'
import FaqAccordeon from './FaqAccordeon'
import { MINIMUM_ORDER_CENTS } from '@/src/lib/checkout'

async function FaqSection() {
	const { t } = await getT('translations')

	const faqs = t('faqItems', { returnObjects: true }) as { title: string; answer: string }[]
	return (
		<div className="flex flex-col max-w-[752px] px-4 mx-auto w-full mt-16 pb-20 lg:pb-30">
			<FaqAccordeon title={t('checkout.minimumFaqTitle')} answer={t('checkout.minimumPolicy', { minimum: `${(MINIMUM_ORDER_CENTS / 100).toFixed(2).replace('.', ',')} EUR` })} idx={0} />
			{faqs.map((faq, idx) => (
				<FaqAccordeon key={faq.title} title={faq.title} answer={faq.answer} idx={idx + 1} />
			))}
		</div>
	)
}

export default FaqSection
