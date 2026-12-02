import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Message, MessageStatus, MessageType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const messageInclude = {
  sender: true,
  reactions: true,
} satisfies Prisma.MessageInclude;

const chatInclude = {
  members: { include: { user: true } },
  messages: {
    orderBy: { createdAt: 'desc' },
    take: 1,
    include: messageInclude,
  },
} satisfies Prisma.ChatInclude;

type MessageWithRelations = Prisma.MessageGetPayload<{
  include: typeof messageInclude;
}>;

type ChatWithRelations = Prisma.ChatGetPayload<{
  include: typeof chatInclude;
}>;

export type CreateMessageInput = {
  text?: string;
  senderId?: string;
  clientId?: string;
  type?: MessageType;
  imageUrl?: string;
  voiceUrl?: string;
  durationSec?: number;
};

@Injectable()
export class ChatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getChats(userId?: string) {
    const chats = await this.prisma.chat.findMany({
      where: userId ? { members: { some: { userId } } } : undefined,
      orderBy: { updatedAt: 'desc' },
      include: chatInclude,
    });

    const mapped = await Promise.all(
      chats.map((chat) => this.toChatSummary(chat, userId)),
    );

    mapped.sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.lastMessageAt.getTime() - a.lastMessageAt.getTime(),
    );

    return { chats: mapped };
  }

  async getChat(chatId: string, userId?: string) {
    await this.assertMember(chatId, userId);

    const chat = await this.prisma.chat.findUnique({
      where: { id: chatId },
      include: chatInclude,
    });

    if (!chat) {
      throw new NotFoundException(`Chat ${chatId} not found`);
    }

    return { chat: await this.toChatSummary(chat, userId) };
  }

  async getMessages(chatId: string, userId?: string) {
    await this.assertMember(chatId, userId);

    const messages = await this.prisma.message.findMany({
      where: { chatId },
      orderBy: { createdAt: 'asc' },
      include: messageInclude,
    });

    return {
      chatId,
      messages: messages.map((message) => this.toClientMessage(message, userId)),
    };
  }

  async createDirectChat(userId: string, otherUserId: string) {
    if (!userId || !otherUserId) {
      throw new BadRequestException('userId and otherUserId are required');
    }
    if (userId === otherUserId) {
      throw new BadRequestException('Cannot create a chat with yourself');
    }

    const candidates = await this.prisma.chat.findMany({
      where: {
        isGroup: false,
        AND: [
          { members: { some: { userId } } },
          { members: { some: { userId: otherUserId } } },
        ],
      },
      include: { members: true },
    });

    const existing = candidates.find((chat) => chat.members.length === 2);
    if (existing) {
      return { chatId: existing.id };
    }

    const chat = await this.prisma.chat.create({
      data: {
        isGroup: false,
        members: {
          create: [{ userId }, { userId: otherUserId }],
        },
      },
    });

    return { chatId: chat.id };
  }

  async matchContacts(
    contacts: Array<{ name: string; phoneNumber: string }>,
    excludeUserId?: string,
  ) {
    // Normalize phone numbers (strip non-digits)
    const normalize = (phone: string) => phone.replace(/\D/g, '');

    const normalizedContacts = contacts.map((c) => {
      const normalized = normalize(c.phoneNumber);
      // Local-format numbers (e.g. 08012345678) have a leading 0 without country code
      const localSuffix =
        normalized.startsWith('0') && normalized.length >= 10
          ? normalized.slice(1)
          : null;
      return {
        name: c.name,
        phoneNumber: c.phoneNumber,
        normalized,
        localSuffix,
      };
    });

    // Find users with matching phone numbers - query with both formats
    // since DB may store with or without '+' prefix, plus local-suffix fallback
    // for numbers registered with CountryPicker (e.g. +2348012345678 vs 08012345678)
    const phoneNumbers = normalizedContacts.map((c) => c.normalized);
    const phoneNumbersWithPlus = phoneNumbers.map((n) => (n.startsWith('+') ? n : '+' + n));
    const allPhoneNumbers = [...new Set([...phoneNumbers, ...phoneNumbersWithPlus])];
    const localSuffixes = [
      ...new Set(
        normalizedContacts
          .map((c) => c.localSuffix)
          .filter((s): s is string => Boolean(s)),
      ),
    ];

    const users = await this.prisma.user.findMany({
      where: {
        OR: [
          { phone: { in: allPhoneNumbers } },
          ...localSuffixes.map((suffix) => ({ phone: { endsWith: suffix } })),
        ],
        // Never match the signed-in user to their own number.
        ...(excludeUserId ? { NOT: { id: excludeUserId } } : {}),
      },
      select: {
        id: true,
        name: true,
        handle: true,
        phone: true,
        avatarUrl: true,
        verified: true,
        business: true,
      },
    });

    // Build lookup map using NORMALIZED phone as key, plus suffix fallback
    const userByPhone = new Map(users.map((u) => [u.phone ? u.phone.replace(/\D/g, '') : '', u]));
    const findMatchedUser = (contact: (typeof normalizedContacts)[number]) => {
      const exact = userByPhone.get(contact.normalized);
      if (exact) return exact;
      if (contact.localSuffix) {
        return users.find((u) => {
          const uDigits = u.phone ? u.phone.replace(/\D/g, '') : '';
          return uDigits.endsWith(contact.localSuffix!);
        });
      }
      return undefined;
    };

    // Persist matched contacts so user discovery only shows people in their contacts
    if (excludeUserId) {
      const upserts = new Map<
        string,
        { contactName: string; phoneNumber: string }
      >();
      for (const contact of normalizedContacts) {
        const matchedUser = findMatchedUser(contact);
        if (matchedUser && !upserts.has(matchedUser.id)) {
          upserts.set(matchedUser.id, {
            contactName: contact.name,
            phoneNumber: contact.phoneNumber,
          });
        }
      }

      if (upserts.size > 0) {
        await Promise.all(
          Array.from(upserts.entries()).map(([contactUserId, info]) =>
            this.prisma.userContact.upsert({
              where: {
                ownerId_contactUserId: {
                  ownerId: excludeUserId,
                  contactUserId,
                },
              },
              create: {
                ownerId: excludeUserId,
                contactUserId,
                contactName: info.contactName,
                phoneNumber: info.phoneNumber,
              },
              update: {
                contactName: info.contactName,
                phoneNumber: info.phoneNumber,
              },
            }),
          ),
        );
      }
    }

    // Match contacts to users
    const matched = normalizedContacts.map((contact) => {
      const user = findMatchedUser(contact);
      if (user) {
        return {
          contactName: contact.name,
          phoneNumber: contact.phoneNumber,
          matched: true,
          user: {
            id: user.id,
            name: user.name,
            username: user.handle ?? '',
            avatarUrl: user.avatarUrl,
            verified: user.verified,
            business: user.business,
          },
        };
      }
      return {
        contactName: contact.name,
        phoneNumber: contact.phoneNumber,
        matched: false,
        user: null,
      };
    });

    return { contacts: matched };
  }

  async createMessage(chatId: string, input: CreateMessageInput) {
    // Idempotency: a retried send with the same clientId returns the
    // previously stored message instead of creating a duplicate.
    if (input.clientId) {
      const existing = await this.prisma.message.findUnique({
        where: { clientId: input.clientId },
        include: messageInclude,
      });
      if (existing) {
        return {
          chatId: existing.chatId,
          message: this.toClientMessage(existing, input.senderId),
          saved: true,
          duplicate: true,
        };
      }
    }

    const chat = await this.prisma.chat.upsert({
      where: { id: chatId },
      update: {},
      create: { id: chatId, isGroup: false },
    });

    if (input.senderId) {
      // Ignore unknown senders so anonymous/demo clients can still post.
      await this.prisma.chatMember
        .upsert({
          where: {
            chatId_userId: { chatId: chat.id, userId: input.senderId },
          },
          update: {},
          create: { chatId: chat.id, userId: input.senderId },
        })
        .catch(() => undefined);
    }

    const message = await this.prisma.message.create({
      data: {
        chatId: chat.id,
        senderId: input.senderId,
        clientId: input.clientId,
        type: input.type ?? inferType(input),
        text: input.text,
        imageUrl: input.imageUrl,
        voiceUrl: input.voiceUrl,
        durationSec: input.durationSec,
      },
      include: messageInclude,
    });

    // Bump the chat so it sorts to the top of the list.
    await this.prisma.chat.update({
      where: { id: chat.id },
      data: { updatedAt: new Date() },
    });

    return {
      chatId: chat.id,
      message: this.toClientMessage(message, input.senderId),
      saved: true,
    };
  }

  async markRead(chatId: string, userId: string) {
    await this.prisma.chatMember.updateMany({
      where: { chatId, userId },
      data: { lastReadAt: new Date() },
    });

    await this.prisma.message.updateMany({
      where: { chatId, NOT: { senderId: userId }, status: { not: 'READ' } },
      data: { status: 'READ' },
    });

    return { chatId, read: true };
  }

  /**
   * A signed-in user may only open conversations they belong to. This keeps
   * a fresh account from reading another account's chat via a guessed id or
   * an old deep link.
   */
  private async assertMember(chatId: string, userId?: string) {
    if (!userId) return;

    const membership = await this.prisma.chatMember.findUnique({
      where: { chatId_userId: { chatId, userId } },
      select: { chatId: true },
    });

    if (!membership) {
      throw new NotFoundException(`Chat ${chatId} not found`);
    }
  }

  private async toChatSummary(chat: ChatWithRelations, userId?: string) {
    const me = userId
      ? chat.members.find((member) => member.userId === userId)
      : undefined;
    const other =
      chat.members.find((member) => member.userId !== userId) ??
      chat.members[0];
    const last = chat.messages[0];

    const unread = me
      ? await this.prisma.message.count({
          where: {
            chatId: chat.id,
            ...(me.lastReadAt ? { createdAt: { gt: me.lastReadAt } } : {}),
            ...(userId ? { NOT: { senderId: userId } } : {}),
          },
        })
      : 0;

    return {
      id: chat.id,
      name: chat.name ?? other?.user.name ?? 'Chat',
      avatar: chat.avatarUrl ?? other?.user.avatarUrl ?? '',
      preview: previewOf(last),
      time: last ? relativeTime(last.createdAt) : '',
      lastMessageAt: last?.createdAt ?? chat.updatedAt,
      unread,
      pinned: me?.pinned ?? false,
      muted: me?.muted ?? false,
      verified: chat.verified || Boolean(other?.user.verified),
      business: Boolean(other?.user.business),
      online: false,
      typing: false,
      delivered: last ? statusOf(last.status) : undefined,
      snippet: snippetOf(last),
    };
  }

  private toClientMessage(message: MessageWithRelations, userId?: string) {
    return {
      id: message.id,
      clientId: message.clientId ?? undefined,
      chatId: message.chatId,
      senderId: message.senderId ?? undefined,
      text: message.text ?? undefined,
      time: timeOf(message.createdAt),
      mine: userId ? message.senderId === userId : false,
      status: statusOf(message.status),
      reaction: message.reactions[0]?.emoji,
      voice:
        message.type === 'VOICE'
          ? formatDuration(message.durationSec ?? 0)
          : undefined,
      voiceUrl:
        message.type === 'VOICE' ? (message.voiceUrl ?? undefined) : undefined,
      durationSec:
        message.type === 'VOICE' ? (message.durationSec ?? undefined) : undefined,
      image: message.imageUrl ?? undefined,
      type: message.type.toLowerCase(),
      createdAt: message.createdAt,
    };
  }
}

function inferType(input: CreateMessageInput): MessageType {
  if (input.voiceUrl) return 'VOICE';
  if (input.imageUrl) return 'IMAGE';
  return 'TEXT';
}

function statusOf(status: MessageStatus): 'sent' | 'delivered' | 'read' {
  return status.toLowerCase() as 'sent' | 'delivered' | 'read';
}

function snippetOf(
  message?: Message,
): 'text' | 'voice' | 'image' | 'product' {
  switch (message?.type) {
    case 'VOICE':
      return 'voice';
    case 'IMAGE':
    case 'VIDEO':
      return 'image';
    default:
      return 'text';
  }
}

function previewOf(message?: Message): string {
  if (!message) return '';
  if (message.text) return message.text;

  switch (message.type) {
    case 'VOICE':
      return 'Sent a voice note';
    case 'IMAGE':
      return 'Photo';
    case 'VIDEO':
      return 'Video';
    case 'FILE':
      return 'Attachment';
    default:
      return '';
  }
}

function relativeTime(date: Date): string {
  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;

  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d`;

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function timeOf(date: Date): string {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
