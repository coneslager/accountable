import { apiPort, webPort, requireFreePorts, startBoth } from './lib.mjs'

await requireFreePorts([['API', apiPort], ['WEB', webPort]])
console.log(`\nAccountable is starting.\n  App: http://127.0.0.1:${webPort}\n  API: http://127.0.0.1:${apiPort}\n`)
startBoth({ apiPort, webPort })
