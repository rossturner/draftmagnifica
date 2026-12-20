import { DurableObject } from 'cloudflare:workers'

const MAX_CONNECTIONS = 40

export class GameRoom extends DurableObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env)
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  override async fetch(request: Request): Promise<Response> {
    if (this.ctx.getWebSockets().length >= MAX_CONNECTIONS) return new Response(null, { status: 429 })
    const pair = new WebSocketPair()
    const kind = new URL(request.url).searchParams.get('screen') === '1' ? 'screen' : 'player'
    this.ctx.acceptWebSocket(pair[1], [kind])
    return new Response(null, { status: 101, webSocket: pair[0] })
  }

  tell(messages: { player: string; screen: string }): void {
    for (const kind of ['player', 'screen'] as const) {
      for (const socket of this.ctx.getWebSockets(kind)) {
        try {
          socket.send(messages[kind])
        } catch {
          try {
            socket.close(1011, 'unavailable')
          } catch (error) {
            console.error(error)
          }
        }
      }
    }
  }

  override webSocketClose(socket: WebSocket, code: number): void {
    socket.close(code === 1005 || code === 1006 ? 1000 : code, 'closing')
  }
}
