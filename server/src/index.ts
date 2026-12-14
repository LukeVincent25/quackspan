import { createGameServer } from './server.ts'

const port = Number(process.env.PORT ?? 3001)
const server = createGameServer()
const actual = await server.listen(port)
console.log(`Quackspan is paddling on http://127.0.0.1:${actual}`)
