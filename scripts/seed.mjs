import path from 'node:path'
import { root, runToEnd } from './lib.mjs'

process.exit(await runToEnd('uv', ['run', 'python', '-m', 'app.seed', '--reset'], { cwd: path.join(root, 'backend') }))
