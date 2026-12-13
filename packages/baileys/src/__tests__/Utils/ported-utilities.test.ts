/* eslint-disable simple-import-sort/imports */

import { describe, expect, it } from '@jest/globals'
import { proto } from 'protococktail'
import {
	CHAT_THEME_PRESETS,
	convertToOggOpus,
	buildSplitPayment,
	isChatThemeExample,
	isOggOpus,
	money,
	prepareChatThemeMessage,
	readMoney,
	readSplitPayment,
	SplitPaymentStatus
} from '../../Utils'

describe('ported xbails utilities', () => {
	it('recognises Ogg Opus and leaves it unchanged', async () => {
		const input = Buffer.concat([Buffer.from('OggS'), Buffer.from('OpusHead')])
		expect(isOggOpus(input)).toBe(true)
		expect(await convertToOggOpus(input)).toBe(input)
	})

	it('encodes and decodes human money values', () => {
		const encoded = money(50, 'idr')
		expect(encoded).toEqual({ value: 50000, offset: 1000, currencyCode: 'IDR' })
		expect(readMoney(encoded)).toEqual({ amount: 50, currencyCode: 'IDR' })
	})

	it('builds a split payment payload', () => {
		const payload = buildSplitPayment({
			splitId: 'split-1',
			total: 100,
			currency: 'USD',
			participants: [{ jid: '123@s.whatsapp.net', amount: 40 }]
		})
		expect(payload.participants[0]).toMatchObject({ jid: '123@s.whatsapp.net', status: SplitPaymentStatus.PENDING })
		expect(readSplitPayment({ message: { splitPaymentMessage: payload } })).toMatchObject({
			splitId: 'split-1',
			total: { amount: 100 }
		})
	})

	it('builds a wire-compatible chat theme protocol message', async () => {
		expect(isChatThemeExample('example')).toBe(true)
		expect(CHAT_THEME_PRESETS.pink).toBe('Pink')
		const message = (await prepareChatThemeMessage({ theme: 'pink' }))!
		expect(message.protocolMessage?.type).toBe(proto.Message.ProtocolMessage.Type.CHAT_THEME_SETTING)
		expect(message.protocolMessage?.chatThemeSetting?.colorSchemeId).toBe('Pink')
	})
})
