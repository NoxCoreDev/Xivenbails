import { Boom } from '@hapi/boom'
import { spawn } from 'node:child_process'

const runFfmpeg = (input: Buffer, args: string[]) =>
	new Promise<Buffer>((resolve, reject) => {
		const proc = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', ...args, 'pipe:1'], {
			stdio: ['pipe', 'pipe', 'pipe']
		})
		const output: Buffer[] = []
		const errors: Buffer[] = []
		proc.stdout.on('data', chunk => output.push(Buffer.from(chunk)))
		proc.stderr.on('data', chunk => errors.push(Buffer.from(chunk)))
		proc.on('error', error => reject(new Boom(`ffmpeg failed to start: ${error.message}`, { statusCode: 500 })))
		proc.on('close', code => {
			if (code !== 0) {
				reject(
					new Boom(`ffmpeg exited with code ${code}: ${Buffer.concat(errors).toString('utf8').slice(0, 500)}`, {
						statusCode: 500
					})
				)
			} else {
				resolve(Buffer.concat(output))
			}
		})
		proc.stdin.on('error', () => {})
		proc.stdin.end(input)
	})

export const isOggOpus = (buffer: unknown): buffer is Buffer =>
	Buffer.isBuffer(buffer) &&
	buffer.length > 4 &&
	buffer.toString('ascii', 0, 4) === 'OggS' &&
	buffer.includes(Buffer.from('OpusHead'))

export const convertToOggOpus = async (buffer: Buffer) =>
	isOggOpus(buffer) ? buffer : runFfmpeg(buffer, ['-vn', '-c:a', 'libopus', '-b:a', '64k', '-f', 'ogg'])
