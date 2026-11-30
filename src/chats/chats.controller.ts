import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ChatsService } from './chats.service';
import { ChatsGateway } from './gateway.gateway';
import { CreateDirectChatDto } from './dto/create-direct-chat.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { MatchContactsDto } from './dto/match-contacts.dto';

@Controller('api/chats')
export class ChatsController {
  constructor(
    private readonly chatsService: ChatsService,
    private readonly chatsGateway: ChatsGateway,
  ) {}

  @Get()
  getChats(@Query('userId') userId?: string) {
    return this.chatsService.getChats(userId);
  }

  @Post()
  createDirectChat(@Body() dto: CreateDirectChatDto) {
    return this.chatsService.createDirectChat(dto.userId, dto.otherUserId);
  }

  @Get(':chatId')
  getChat(@Param('chatId') chatId: string, @Query('userId') userId?: string) {
    return this.chatsService.getChat(chatId, userId);
  }

  @Get(':chatId/messages')
  getMessages(
    @Param('chatId') chatId: string,
    @Query('userId') userId?: string,
  ) {
    return this.chatsService.getMessages(chatId, userId);
  }

  @Post(':chatId/messages')
  async createMessage(
    @Param('chatId') chatId: string,
    @Body() dto: CreateMessageDto,
  ) {
    const result = await this.chatsService.createMessage(chatId, dto);
    this.chatsGateway.broadcastMessage(chatId, result.message);
    return result;
  }

  @Post(':chatId/read')
  markRead(
    @Param('chatId') chatId: string,
    @Body('userId') userId: string,
  ) {
    return this.chatsService.markRead(chatId, userId);
  }

  @Post('match-contacts')
  matchContacts(@Body() dto: MatchContactsDto) {
    return this.chatsService.matchContacts(dto.contacts, dto.userId);
  }
}
