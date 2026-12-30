// PreToolUse hook: blocks any edit to .env. Exit code 2 blocks the tool call and shows stderr to the agent.
// A shell command can write a file in too many ways to tell apart, so any command that names .env is blocked.
import fs from 'node:fs'
import path from 'node:path'

const { tool_input: input = {} } = JSON.parse(fs.readFileSync(0, 'utf8'))
const file = input.file_path ?? input.notebook_path
// .env itself, not .env.example and not process.env.
const namesEnv = /(^|[^\w.-])\.env(?![\w.-])/i

if ((file && path.basename(file).toLowerCase() === '.env') || (input.command && namesEnv.test(input.command))) {
  console.error('Blocked: .env holds secrets, so the agent may not edit it. Ask the user to make the change.')
  process.exit(2)
}
