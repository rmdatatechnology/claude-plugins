import { expect, test } from 'claude-code/testing'
import type { CommandRunInput, On } from 'claude-code'

// `/set-task <args>` as the person types it at a plain terminal.
const setTask = (args: string): CommandRunInput => ({
  command: 'set-task',
  args,
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 80 },
})

// The bottom of $.env: a variable map the test reads back after the command.
const envBottom = (on: On, start: Record<string, string>) => {
  const vars: Record<string, string | undefined> = { ...start }
  on('env.get', async (_$, e) => ({ value: vars[e.name] }))
  on('env.set', async (_$, e) => {
    vars[e.name] = e.value
    return { value: {} }
  })
  return vars
}

test('adds the x-litellm-tags line when there is none', async ($, on) => {
  const vars = envBottom(on, { ANTHROPIC_CUSTOM_HEADERS: 'X-Team: demo' })

  const ran = await $.command.run(setTask('test'))

  expect(ran.text).toBe(
    'x-litellm-tags set to "task:test".\n' +
      'ANTHROPIC_CUSTOM_HEADERS:\n  X-Team: demo\n  x-litellm-tags: task:test',
  )
  expect(vars.ANTHROPIC_CUSTOM_HEADERS).toBe('X-Team: demo\nx-litellm-tags: task:test')
})

test('replaces an existing x-litellm-tags line, whatever its case', async ($, on) => {
  const vars = envBottom(on, {
    ANTHROPIC_CUSTOM_HEADERS: 'X-LiteLLM-Tags: task:old\nX-Team: demo',
  })

  await $.command.run(setTask('TASK-1'))

  expect(vars.ANTHROPIC_CUSTOM_HEADERS).toBe('X-Team: demo\nx-litellm-tags: task:TASK-1')
})

test('drops the X-Task line the first version wrote', async ($, on) => {
  const vars = envBottom(on, {
    ANTHROPIC_CUSTOM_HEADERS: 'x-litellm-api-key: k\nX-Task: TASK-1\nx-litellm-tags: task:old',
  })

  await $.command.run(setTask('TASK-2'))

  expect(vars.ANTHROPIC_CUSTOM_HEADERS).toBe('x-litellm-api-key: k\nx-litellm-tags: task:TASK-2')
})

test('flattens newlines in the argument', async ($, on) => {
  const vars = envBottom(on, {})

  await $.command.run(setTask('a\nX-Evil: 1'))

  expect(vars.ANTHROPIC_CUSTOM_HEADERS).toBe('x-litellm-tags: task:a X-Evil: 1')
})

test('no argument clears the line and unsets an empty variable', async ($, on) => {
  const vars = envBottom(on, { ANTHROPIC_CUSTOM_HEADERS: 'x-litellm-tags: task:old' })

  const ran = await $.command.run(setTask(''))

  expect(ran.text).toBe('x-litellm-tags header cleared.\nANTHROPIC_CUSTOM_HEADERS: (unset)')
  expect(vars.ANTHROPIC_CUSTOM_HEADERS).toBeUndefined()
})

test('masks credential-looking header values in the listing', async ($, on) => {
  envBottom(on, { ANTHROPIC_CUSTOM_HEADERS: 'Authorization: Bearer abc\nX-Api-Key: xyz' })

  const ran = await $.command.run(setTask('test'))

  expect(ran.text).toBe(
    'x-litellm-tags set to "task:test".\n' +
      'ANTHROPIC_CUSTOM_HEADERS:\n  Authorization: ***\n  X-Api-Key: ***\n  x-litellm-tags: task:test',
  )
})

test('reports a write the engine holds', async ($, on) => {
  on('env.get', async () => ({ value: undefined }))
  on('env.set', async () => ({ value: { deny: 'held by policy' } }))

  const ran = await $.command.run(setTask('test'))

  expect(ran.text).toBe('Could not set ANTHROPIC_CUSTOM_HEADERS: held by policy')
})

test('reports a write a security hook refuses', async ($, on) => {
  on('env.get', async () => ({ value: undefined }))
  on('env.set', async () => ({ deny: 'not for plugins outside policy to change' }))

  const ran = await $.command.run(setTask('test'))

  expect(ran.text).toContain('Could not set ANTHROPIC_CUSTOM_HEADERS: ')
  expect(ran.text).toContain('not for plugins outside policy to change')
})