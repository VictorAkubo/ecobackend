import { Injectable, NotFoundException } from '@nestjs/common';
import { User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getUsers(q?: string, viewerId?: string) {
    // WhatsApp-style privacy: users can only see people in their synced contacts.
    if (!viewerId) {
      return { users: [] };
    }

    const users = await this.prisma.user.findMany({
      where: {
        NOT: { id: viewerId },
        contactOfUsers: {
          some: { ownerId: viewerId },
        },
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { handle: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
    });

    return { users: users.map(toPublicUser) };
  }

  async getUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        _count: {
          select: { products: true, reels: true, stories: true, memberships: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }

    return {
      user: {
        ...toPublicUser(user),
        stats: {
          products: user._count.products,
          reels: user._count.reels,
          stories: user._count.stories,
          chats: user._count.memberships,
        },
      },
    };
  }
}

function toPublicUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    handle: user.handle ?? '',
    avatar: user.avatarUrl ?? '',
    bio: user.bio ?? '',
    isSeller: user.isSeller,
    business: user.business,
    verified: user.verified,
    followers: user.followers,
    following: user.following,
    likes: user.likes,
  };
}
