export const SplitPaymentStatus = Object.freeze({ PENDING: 0, PAID: 1 } as const)
export type SplitPaymentStatus = (typeof SplitPaymentStatus)[keyof typeof SplitPaymentStatus]

export const MONEY_OFFSET = 1000

type Money = { value: number; offset: number; currencyCode: string }
type SplitParticipantInput = { jid: string; amount?: number; currency?: string; status?: SplitPaymentStatus }
type SplitPaymentInput = {
	splitId: string
	total?: number
	currency?: string
	description?: string
	requesterJid?: string
	participants: SplitParticipantInput[]
	createdAt?: number
}

const drop = <T extends Record<string, unknown>>(object: T) => {
	for (const key of Object.keys(object)) if (object[key] === null || object[key] === undefined) delete object[key]
	return object
}

export const money = (amount: number, currencyCode: string, offset = MONEY_OFFSET): Money => {
	const value = Number(amount)
	if (!Number.isFinite(value) || value < 0) throw new TypeError('money needs a non-negative amount')
	if (typeof currencyCode !== 'string' || currencyCode.length !== 3)
		throw new TypeError('money needs a three letter currency code, like IDR or USD')
	if (!Number.isInteger(offset) || offset <= 0) throw new TypeError('money offset must be a positive integer')
	return { value: Math.round(value * offset), offset, currencyCode: currencyCode.toUpperCase() }
}

export const readMoney = (value?: Partial<Money> | null) => {
	if (!value?.offset) return undefined
	return { amount: Number(value.value) / Number(value.offset), currencyCode: value.currencyCode }
}

export const buildSplitPayment = ({
	splitId,
	total,
	currency,
	description,
	requesterJid,
	participants = [],
	createdAt
}: SplitPaymentInput) => {
	if (!splitId) throw new TypeError('splitPayment needs a splitId, the update message is keyed on it')
	if (!participants.length) throw new TypeError('splitPayment needs at least one participant')
	return drop({
		splitId: String(splitId),
		totalAmount: total === undefined ? undefined : money(total, currency!),
		description,
		requesterJid,
		participants: participants.map((participant, index) => {
			if (!participant?.jid) throw new TypeError(`splitPayment participant ${index} needs a jid`)
			return drop({
				jid: participant.jid,
				amount:
					participant.amount === undefined ? undefined : money(participant.amount, participant.currency ?? currency!),
				status: participant.status ?? SplitPaymentStatus.PENDING
			})
		}),
		createdAtMs: createdAt === undefined ? Date.now() : Number(createdAt)
	})
}

export const readSplitPayment = (msg: any) => {
	const split = (msg?.message ?? msg)?.splitPaymentMessage
	if (!split) return null
	return drop({
		splitId: split.splitId,
		total: readMoney(split.totalAmount),
		description: split.description,
		requesterJid: split.requesterJid,
		createdAtMs: split.createdAtMs === undefined ? undefined : Number(split.createdAtMs),
		participants: (split.participants ?? []).map((participant: any) =>
			drop({ jid: participant.jid, amount: readMoney(participant.amount), status: participant.status })
		)
	})
}
