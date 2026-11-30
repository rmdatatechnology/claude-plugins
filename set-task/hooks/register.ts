import type { Register } from 'claude-code'

const HEADER = 'x-litellm-tags'

// The header the first version of this mod wrote; dropped so it does not linger.
const LEGACY_HEADER = 'x-task'

// ANTHROPIC_CUSTOM_HEADERS holds one `Name: Value` per line. Drop our own
// line and keep whatever other headers were already set.
const otherHeaders = (headers: string | undefined) =>
  (headers ?? '')
    .split(/\r?\n/)
    .filter(line => line.trim() !== '')
    .filter(line => {
      const name = line.trim().toLowerCase()
      return !name.startsWith(`${HEADER}:`) && !name.startsWith(`${LEGACY_HEADER}:`)
    })

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'set-task',
      description: `Set the "${HEADER}: task:<name>" header sent with API requests (no argument clears it)`,
    })

    return next(e)
  })

  on('command.run', { command: 'set-task' }, async ($, e) => {
    // Collapse whitespace so a pasted newline cannot smuggle in a second header.
    const task = e.args.replace(/\s+/g, ' ').trim()
    const lines = otherHeaders(await $.env.get('ANTHROPIC_CUSTOM_HEADERS'))
    if (task !== '') lines.push(`${HEADER}: task:${task}`)

    // A policy hold resolves with { deny }; a security hook's deny rejects instead.
    let deny: string | undefined
    try {
      const set = await $.env.set(
        'ANTHROPIC_CUSTOM_HEADERS',
        lines.length > 0 ? lines.join('\n') : undefined,
      )
      deny = set.deny
    } catch (error) {
      deny = error instanceof Error ? error.message : String(error)
    }
    if (deny !== undefined) return { text: `Could not set ANTHROPIC_CUSTOM_HEADERS: ${deny}` }

    const done = task === '' ? `${HEADER} header cleared.` : `${HEADER} set to "task:${task}".`
    return { text: `${done}\n${describe(await $.env.get('ANTHROPIC_CUSTOM_HEADERS'))}` }
  })
}

// The command's output lands in the transcript the model reads, so values of
// credential-looking headers are masked.
const SECRET = /auth|key|token|secret|cookie|password/i

const describe = (headers: string | undefined) => {
  const lines = (headers ?? '').split(/\r?\n/).filter(line => line.trim() !== '')
  if (lines.length === 0) return 'ANTHROPIC_CUSTOM_HEADERS: (unset)'

  const shown = lines.map(line => {
    const colon = line.indexOf(':')
    return colon > 0 && SECRET.test(line.slice(0, colon)) ? `${line.slice(0, colon)}: ***` : line
  })
  return ['ANTHROPIC_CUSTOM_HEADERS:', ...shown.map(line => `  ${line}`)].join('\n')
}
