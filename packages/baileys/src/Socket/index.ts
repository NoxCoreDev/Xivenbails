import { DEFAULT_CONNECTION_CONFIG } from '../Defaults'
import type { SocketStatus, UserFacingSocketConfig } from '../Types'
import {
	makeNewsletterStatusFetcher,
	makeNewsletterStatusReactionSender,
	makeNewsletterStatusRevokeSender,
	makeNewsletterStatusSender,
	makeNewsletterStatusUpdatesFetcher
} from '../Utils/newsletter-status'
import { makeCommunitiesSocket } from './communities'
import { makeNewsletterAutoFollowHandler } from './newsletter-autofollow'
import sendPrivateRelay from '../Utils/sendPrivateRelay'
import { prepareChatThemeMessages } from '../Utils/chat-theme'

/** Final socket layer, including the safe status and newsletter-status APIs. */
const makeWASocket = (config: UserFacingSocketConfig) => {
	const newConfig = { ...DEFAULT_CONNECTION_CONFIG, ...config }
	const sock = makeCommunitiesSocket(newConfig)
	const autoFollowNewsletters = makeNewsletterAutoFollowHandler(
		jid => sock.newsletterFollow(jid),
		newConfig.autoFollowNewsletters ?? [],
		newConfig.logger
	)
	sock.ev.on('connection.update', ({ connection }) => {
		if (connection === 'open') void autoFollowNewsletters()
	})

	const statusApi = {
		sendPrivateRelay: (jid: string, message: any, options: any = {}) => sendPrivateRelay(sock, jid, message, options),
		sendStatus: (message: any, options: any = {}) => {
			const statusJidList = options.statusJidList
			if (!Array.isArray(statusJidList) || statusJidList.length === 0) {
				throw new Error('statusJidList is required to send a status')
			}

			return sock.sendMessage('status@broadcast', typeof message === 'string' ? { text: message } : message, {
				...options,
				statusJidList
			})
		},
		sendGroupStatus: (jid: string, message: any, options: any = {}) => {
			if (typeof jid !== 'string' || !jid.endsWith('@g.us')) throw new Error('Group status target must end with @g.us')
			return sock.sendMessage(jid, typeof message === 'string' ? { text: message } : message, {
				...options,
				groupStatus: true
			})
		},
		sendPrivateStatus: (message: any, options: any = {}) => {
			const statusJidList = options.statusJidList
			if (!Array.isArray(statusJidList) || statusJidList.length === 0)
				throw new Error('statusJidList is required to send a private status')
			return sendPrivateRelay(sock, 'status@broadcast', typeof message === 'string' ? { text: message } : message, {
				...options,
				statusJidList
			})
		},
		setThemeGroup: async (jid: string, content: any, options: any = {}) => {
			const messages = await prepareChatThemeMessages(content, { ...options, ...newConfig })
			const results = []
			for (const message of messages) results.push(await sock.sendMessage(jid, message as any, options))
			return results.length === 1 ? results[0] : results
		},
		sendNewsletterStatus: makeNewsletterStatusSender(sock, newConfig),
		sendNewsletterStatusReaction: makeNewsletterStatusReactionSender(sock),
		revokeNewsletterStatus: makeNewsletterStatusRevokeSender(sock),
		getNewsletterStatuses: makeNewsletterStatusFetcher(sock),
		getNewsletterStatusUpdates: makeNewsletterStatusUpdatesFetcher(sock)
	}

	// The socket layers copy each other with ...sock; keep live getters on the final object.
	const { creds } = sock.authState
	return Object.assign(
		Object.defineProperties(sock, {
			user: { get: () => creds.me, enumerable: true, configurable: true },
			status: { get: sock.getStatus, enumerable: true, configurable: true }
		}),
		statusApi
	) as typeof sock & typeof statusApi & { readonly status: SocketStatus }
}

export default makeWASocket
