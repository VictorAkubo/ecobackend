import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReelDto } from './dto/create-reel.dto';
import { CreateStoryDto } from './dto/create-story.dto';

@Injectable()
export class ContentService {
  constructor(private readonly prisma: PrismaService) {}

  async getReels() {
    const reels = await this.prisma.reel.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        author: true,
        product: { include: { seller: true } },
      },
    });

    return {
      reels: reels.map((reel) => toReel(reel)),
    };
  }

  async createReel(dto: CreateReelDto) {
    const reel = await this.prisma.reel.create({
      data: {
        authorId: dto.authorId,
        imageUrl: dto.imageUrl,
        videoUrl: dto.videoUrl,
        caption: dto.caption,
        productId: dto.productId,
      },
      include: {
        author: true,
        product: { include: { seller: true } },
      },
    });

    return { reel: toReel(reel) };
  }

  async getStories(userId?: string) {
    const now = new Date();
    // Purge expired stories (> 24h) so deleted/expired statuses never linger
    await this.prisma.story.deleteMany({
      where: { expiresAt: { lte: now } },
    });

    const stories = await this.prisma.story.findMany({
      where: { expiresAt: { gt: now } },
      orderBy: { createdAt: 'asc' },
      include: { author: true },
    });

    return {
      stories: stories.map((story) => ({
        id: story.id,
        authorId: story.authorId,
        name: story.author.name,
        avatar: story.author.avatarUrl ?? '',
        image: story.imageUrl ?? '',
        caption: story.caption ?? '',
        live: story.live,
        isYou: story.authorId === userId,
        createdAt: story.createdAt,
        expiresAt: story.expiresAt,
      })),
    };
  }

  async createStory(dto: CreateStoryDto) {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const story = await this.prisma.story.create({
      data: {
        authorId: dto.authorId,
        imageUrl: dto.imageUrl,
        caption: dto.caption,
        expiresAt,
      },
      include: { author: true },
    });

    return {
      story: {
        id: story.id,
        authorId: story.authorId,
        name: story.author.name,
        avatar: story.author.avatarUrl ?? '',
        image: story.imageUrl ?? '',
        caption: story.caption ?? '',
        live: story.live,
        isYou: true,
        createdAt: story.createdAt,
      },
    };
  }
}

function toReel(reel: {
  id: string;
  authorId: string;
  caption: string | null;
  imageUrl: string;
  videoUrl: string | null;
  audio: string | null;
  likes: number;
  comments: number;
  shares: number;
  author: { name: string; avatarUrl: string | null; handle: string | null };
  product: {
    id: string;
    name: string;
    description: string | null;
    price: unknown;
    currency: string;
    category: string;
    imageUrl: string | null;
    rating: number;
    reviews: number;
    stock: number;
    sellerId: string;
    seller: { name: string; avatarUrl: string | null; verified: boolean; handle: string | null };
  } | null;
}) {
  const product = reel.product
    ? {
        id: reel.product.id,
        name: reel.product.name,
        description: reel.product.description ?? '',
        price: `${reel.product.currency === 'NGN' ? '₦' : reel.product.currency === 'EUR' ? '€' : reel.product.currency === 'GBP' ? '£' : '$'}${Number(reel.product.price).toFixed(2)}`,
        priceValue: Number(reel.product.price),
        currency: reel.product.currency,
        seller: reel.product.seller.name,
        sellerId: reel.product.sellerId,
        sellerAvatar: reel.product.seller.avatarUrl ?? '',
        sellerVerified: reel.product.seller.verified,
        sellerHandle: reel.product.seller.handle ?? '',
        category: reel.product.category,
        rating: reel.product.rating.toFixed(1),
        reviews: compactNumber(reel.product.reviews),
        stock: reel.product.stock,
        image: reel.product.imageUrl ?? '',
      }
    : null;

  return {
    id: reel.id,
    authorId: reel.authorId,
    author: reel.author.name,
    handle: reel.author.handle ?? '',
    avatar: reel.author.avatarUrl ?? '',
    caption: reel.caption ?? '',
    image: reel.imageUrl,
    videoUrl: reel.videoUrl ?? '',
    likes: compactNumber(reel.likes),
    comments: compactNumber(reel.comments),
    shares: compactNumber(reel.shares),
    audio: reel.audio ?? `Original audio · ${reel.author.name}`,
    product,
  };
}

function compactNumber(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(value);
}
