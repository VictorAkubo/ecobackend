import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { MessageType } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { ChatsService } from './chats.service';

type SendMessagePayload = {
  chatId: string;
  text?: string;
  senderId?: string;
  clientId?: string;
  type?: MessageType;
  imageUrl?: string;
  voiceUrl?: string;
  durationSec?: number;
};

@WebSocketGateway({ cors: { origin: '*' } })
export class ChatsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() server: Server;

  constructor(private readonly chatsService: ChatsService) {}

  afterInit() {
    console.log('🔌 Socket.io server initialized');
  }

  handleConnection(client: Socket) {
    console.log(`👤 Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`👋 Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join')
  handleJoinChat(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: string | { chatId: string },
  ) {
    const chatId = typeof payload === 'string' ? payload : payload?.chatId;
    if (!chatId) return { ok: false, error: 'chatId is required' };

    client.join(`chat-${chatId}`);
    console.log(`📍 Client ${client.id} joined chat-${chatId}`);
    return { ok: true, chatId };
  }

  @SubscribeMessage('leave')
  handleLeaveChat(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: string | { chatId: string },
  ) {
    const chatId = typeof payload === 'string' ? payload : payload?.chatId;
    if (!chatId) return { ok: false, error: 'chatId is required' };

    client.leave(`chat-${chatId}`);
    return { ok: true, chatId };
  }

  @SubscribeMessage('send-message')
  async handleMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SendMessagePayload,
  ) {
    if (!payload?.chatId) return { ok: false, error: 'chatId is required' };

    const { chatId, ...input } = payload;
    const result = await this.chatsService.createMessage(chatId, input);

    this.broadcastMessage(chatId, result.message);

    return result;
  }

  /** Broadcast a message saved over REST to everyone in the chat room. */
  broadcastMessage(chatId: string, message: unknown) {
    this.server
      ?.to(`chat-${chatId}`)
      .emit('receive-message', { ...(message as object), chatId });
  }
}
