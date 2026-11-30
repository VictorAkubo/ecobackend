import { MessageStatus, MessageType, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Default password for all demo users: "Eco@123"
const DEFAULT_PASSWORD_HASH =
  '$2b$12$ZiOHyu1fkW2W3IQZGEHtz.IyEb459Jko7nGvHVP6qR8cWiKxudKNC'; // bcrypt hash of "Eco@123"

type MessageSeed = {
  text?: string;
  sender: 'me' | 'them';
  status?: MessageStatus;
  type?: MessageType;
  imageUrl?: string;
  voiceSec?: number;
  reaction?: string;
};

type ChatSeed = {
  id: string;
  name?: string;
  avatarUrl: string;
  isGroup?: boolean;
  verified?: boolean;
  memberIds: string[];
  pinned?: boolean;
  muted?: boolean;
  unread?: boolean;
  /** Number of leading messages the demo user has already read. */
  readUpTo?: number;
  lastMinutesAgo: number;
  messages: MessageSeed[];
};

const USERS = [
  {
    id: 'u_me',
    email: 'you@Eco.app',
    name: 'You',
    handle: '@you',
    avatarUrl: 'https://randomuser.me/api/portraits/men/32.jpg',
    bio: 'Building Eco 🌿',
    isSeller: true,
    followers: 128_600,
    following: 600,
    likes: 4_800_000,
    password: DEFAULT_PASSWORD_HASH,
  },
  {
    id: 'u_greenfield',
    email: 'hello@greenfield.farm',
    name: 'GreenField Farms',
    handle: '@greenfield',
    avatarUrl:
      'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=200&q=80',
    business: true,
    verified: true,
    isSeller: true,
    password: DEFAULT_PASSWORD_HASH,
  },
  {
    id: 'u_ecoempire',
    email: 'deals@ecoempire.market',
    name: 'Eco Empire Market',
    handle: '@ecoempire',
    avatarUrl:
      'https://images.unsplash.com/photo-1471943311424-646960669fbc?auto=format&fit=crop&w=200&q=80',
    business: true,
    verified: true,
    isSeller: true,
    password: DEFAULT_PASSWORD_HASH,
  },
  {
    id: 'u_sienna',
    email: 'sienna@Eco.app',
    name: 'Sienna',
    handle: '@sienna.travels',
    avatarUrl: 'https://randomuser.me/api/portraits/women/44.jpg',
    password: DEFAULT_PASSWORD_HASH,
  },
  {
    id: 'u_haris',
    email: 'haris@Eco.app',
    name: 'Haris',
    handle: '@haris',
    avatarUrl: 'https://randomuser.me/api/portraits/men/75.jpg',
    password: DEFAULT_PASSWORD_HASH,
  },
  {
    id: 'u_esther',
    email: 'esther@Eco.app',
    name: 'Esther Howard',
    handle: '@esther',
    avatarUrl: 'https://randomuser.me/api/portraits/women/65.jpg',
    password: DEFAULT_PASSWORD_HASH,
  },
  {
    id: 'u_agritech',
    email: 'sales@agritech.io',
    name: 'AgriTech Sellers',
    handle: '@agritech',
    avatarUrl:
      'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=200&q=80',
    business: true,
    verified: true,
    isSeller: true,
    password: DEFAULT_PASSWORD_HASH,
  },
  {
    id: 'u_naturesbest',
    email: 'orders@naturesbest.farm',
    name: "Nature's Best",
    handle: '@naturesbest',
    avatarUrl:
      'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=200&q=80',
    business: true,
    verified: true,
    isSeller: true,
    password: DEFAULT_PASSWORD_HASH,
  },
  {
    id: 'u_alex',
    email: 'alex@Eco.app',
    name: 'Alex',
    handle: '@alex',
    avatarUrl: 'https://randomuser.me/api/portraits/men/36.jpg',
    password: DEFAULT_PASSWORD_HASH,
  },
  {
    id: 'u_abdullah',
    email: 'abdullah@Eco.app',
    name: 'Abdullah',
    handle: '@abdullah',
    avatarUrl: 'https://randomuser.me/api/portraits/men/22.jpg',
    password: DEFAULT_PASSWORD_HASH,
  },
];

const CHATS: ChatSeed[] = [
  {
    id: 'c1',
    avatarUrl:
      'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=200&q=80',
    verified: true,
    memberIds: ['u_me', 'u_greenfield'],
    pinned: true,
    unread: true,
    readUpTo: 3,
    lastMinutesAgo: 2,
    messages: [
      {
        text: 'Hi 👋 thanks for reaching out to GreenField Farms.',
        sender: 'them',
      },
      {
        text: 'I’d like to order 2 bags of the organic corn seeds.',
        sender: 'me',
        status: 'READ',
      },
      {
        text: 'Great choice. We have plenty in stock this week.',
        sender: 'them',
      },
      {
        text: 'Your order of organic corn seeds ships today 🌱',
        sender: 'them',
        reaction: '👍',
      },
      { text: 'Perfect. Can I pay on delivery?', sender: 'me', status: 'READ' },
      {
        text: 'Yes — cash or transfer on arrival. I’ll send the invoice now.',
        sender: 'them',
      },
      {
        sender: 'me',
        status: 'DELIVERED',
        type: 'VOICE',
        voiceSec: 14,
      },
    ],
  },
  {
    id: 'c2',
    avatarUrl:
      'https://images.unsplash.com/photo-1471943311424-646960669fbc?auto=format&fit=crop&w=200&q=80',
    verified: true,
    memberIds: ['u_me', 'u_ecoempire'],
    pinned: true,
    unread: true,
    readUpTo: 4,
    lastMinutesAgo: 14,
    messages: [
      { text: 'Welcome to Eco Empire Market 🌿', sender: 'them' },
      { text: 'New season deals are live. Up to 30% off 🛒', sender: 'them' },
      {
        text: 'Which categories are on sale?',
        sender: 'me',
        status: 'READ',
      },
      {
        text: 'Seeds, organic produce and farm tools. Tap the Market tab to browse.',
        sender: 'them',
      },
      {
        sender: 'them',
        type: 'IMAGE',
        imageUrl:
          'https://images.unsplash.com/photo-1471943311424-646960669fbc?auto=format&fit=crop&w=800&q=80',
      },
    ],
  },
  {
    id: 'c3',
    avatarUrl: 'https://randomuser.me/api/portraits/women/44.jpg',
    memberIds: ['u_me', 'u_sienna'],
    lastMinutesAgo: 18,
    messages: [
      { text: 'Did you see the new travel reel?', sender: 'them' },
      {
        text: 'That reel is unreal 🔥',
        sender: 'me',
        status: 'READ',
      },
      {
        text: 'Right? The colors are wild. Let’s shoot there next week.',
        sender: 'them',
      },
    ],
  },
  {
    id: 'c4',
    avatarUrl: 'https://randomuser.me/api/portraits/men/75.jpg',
    memberIds: ['u_me', 'u_haris'],
    lastMinutesAgo: 32,
    messages: [
      { text: 'Going live in 10?', sender: 'them' },
      { text: 'Live in 10?', sender: 'me', status: 'READ' },
      { text: 'Yep. Mic check first 🎙️', sender: 'them' },
    ],
  },
  {
    id: 'c5',
    avatarUrl: 'https://randomuser.me/api/portraits/women/65.jpg',
    memberIds: ['u_me', 'u_esther'],
    muted: true,
    unread: true,
    readUpTo: 1,
    lastMinutesAgo: 60,
    messages: [
      {
        text: 'Hey! Listen to this idea when you get a sec.',
        sender: 'them',
      },
      { sender: 'them', type: 'VOICE', voiceSec: 42 },
      {
        text: 'Playing it now 🎧',
        sender: 'me',
        status: 'DELIVERED',
      },
    ],
  },
  {
    id: 'c6',
    name: 'AgriTech Sellers',
    avatarUrl:
      'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=200&q=80',
    isGroup: true,
    verified: true,
    memberIds: ['u_me', 'u_agritech', 'u_abdullah', 'u_sienna'],
    lastMinutesAgo: 180,
    messages: [
      { text: 'Welcome to the AgriTech Sellers group 🌾', sender: 'them' },
      {
        text: 'The irrigation kit is back in stock',
        sender: 'them',
      },
      {
        text: 'Nice — I’ll share it in the market.',
        sender: 'me',
        status: 'READ',
      },
    ],
  },
  {
    id: 'c7',
    avatarUrl:
      'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=200&q=80',
    verified: true,
    memberIds: ['u_me', 'u_naturesbest'],
    lastMinutesAgo: 60 * 26,
    messages: [
      {
        text: 'Fresh heritage tomatoes just harvested 🍅',
        sender: 'them',
      },
      {
        sender: 'them',
        type: 'IMAGE',
        imageUrl:
          'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=800&q=80',
      },
    ],
  },
  {
    id: 'c8',
    name: 'Eco Creators',
    avatarUrl: 'https://randomuser.me/api/portraits/men/36.jpg',
    isGroup: true,
    memberIds: ['u_me', 'u_alex', 'u_sienna', 'u_haris'],
    muted: true,
    lastMinutesAgo: 60 * 30,
    messages: [
      { text: 'New campaign brief uploaded', sender: 'them' },
      { text: 'Reviewing it tonight ✅', sender: 'me', status: 'READ' },
    ],
  },
];

const PRODUCTS = [
  {
    id: 'p1',
    name: 'Organic Corn Seeds',
    price: 4.99,
    category: 'Seeds',
    rating: 4.9,
    reviews: 1200,
    stock: 240,
    sellerId: 'u_greenfield',
    imageUrl:
      'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'p2',
    name: 'Heritage Tomatoes',
    price: 12,
    category: 'Produce',
    rating: 4.8,
    reviews: 840,
    stock: 80,
    sellerId: 'u_naturesbest',
    imageUrl:
      'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'p3',
    name: 'Forest Honey',
    price: 18.5,
    category: 'Organic',
    rating: 5,
    reviews: 312,
    stock: 60,
    sellerId: 'u_ecoempire',
    imageUrl:
      'https://images.unsplash.com/photo-1471943311424-646960669fbc?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'p4',
    name: 'Cedar Planters',
    price: 36,
    category: 'Tools',
    rating: 4.7,
    reviews: 96,
    stock: 25,
    sellerId: 'u_agritech',
    imageUrl:
      'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'p5',
    name: 'Free-range Eggs',
    price: 9.4,
    category: 'Livestock',
    rating: 4.9,
    reviews: 529,
    stock: 120,
    sellerId: 'u_greenfield',
    imageUrl:
      'https://images.unsplash.com/photo-1506976785307-8732e854ad03?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'p6',
    name: 'Drip Irrigation Kit',
    price: 349,
    category: 'Tools',
    rating: 4.6,
    reviews: 214,
    stock: 12,
    sellerId: 'u_agritech',
    imageUrl:
      'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=800&q=80',
  },
];

const CAMPAIGNS = [
  {
    id: 'ad1',
    tag: 'Sponsored · Eco Empire',
    title: 'Harvest season savings',
    subtitle: 'Up to 30% off seeds, tools and organic produce this week only.',
    cta: 'Shop the sale',
    imageUrl:
      'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=1400&q=80',
    advertiserId: 'u_ecoempire',
    budget: 5000,
  },
  {
    id: 'ad2',
    tag: 'Featured seller',
    title: 'GreenField Farms',
    subtitle: 'Trusted by 12k growers. Free delivery on orders above $50.',
    cta: 'Visit store',
    imageUrl:
      'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1400&q=80',
    advertiserId: 'u_greenfield',
    budget: 2500,
  },
];

const STORIES = [
  {
    id: 'st1',
    authorId: 'u_sienna',
    imageUrl:
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80',
    caption: 'Golden hour',
    live: false,
  },
  {
    id: 'st2',
    authorId: 'u_haris',
    imageUrl:
      'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=900&q=80',
    caption: 'Live from the ridge',
    live: true,
  },
  {
    id: 'st3',
    authorId: 'u_esther',
    imageUrl:
      'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=900&q=80',
    caption: 'Studio day',
    live: false,
  },
  {
    id: 'st4',
    authorId: 'u_greenfield',
    imageUrl:
      'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=900&q=80',
    caption: 'Harvest morning',
    live: false,
  },
  {
    id: 'st5',
    authorId: 'u_alex',
    imageUrl:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80',
    caption: 'Lake house',
    live: false,
  },
];

const REELS = [
  {
    id: 'r1',
    authorId: 'u_sienna',
    caption: 'Winding through the clouds.',
    imageUrl:
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
    audio: 'Original audio · Sienna',
    likes: 2600,
    comments: 1000,
    shares: 214,
  },
  {
    id: 'r2',
    authorId: 'u_haris',
    caption: 'Chase the light.',
    imageUrl:
      'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=1200&q=80',
    audio: 'Original audio · Haris',
    likes: 18200,
    comments: 2100,
    shares: 890,
  },
  {
    id: 'r3',
    authorId: 'u_alex',
    caption: 'Still water, loud thoughts.',
    imageUrl:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80',
    audio: 'Original audio · Alex',
    likes: 9400,
    comments: 512,
    shares: 301,
  },
];

async function main() {
  console.log('🌱 Seeding Eco database...');

  for (const user of USERS) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: user,
      create: user,
    });
  }
  console.log(`👤 ${USERS.length} users`);

  for (const seed of CHATS) {
    const {
      messages,
      memberIds,
      lastMinutesAgo,
      unread,
      readUpTo,
      pinned,
      muted,
      ...chatData
    } = seed;

    const base = Date.now() - lastMinutesAgo * 60_000;
    const createdAtFor = (index: number) =>
      new Date(base - (messages.length - 1 - index) * 60_000);

    // Where the demo user's read cursor sits, so unread counts match the UI.
    const lastReadAt = !unread
      ? new Date()
      : readUpTo
        ? createdAtFor(readUpTo - 1)
        : null;

    await prisma.chat.upsert({
      where: { id: seed.id },
      update: chatData,
      create: chatData,
    });

    for (const [index, userId] of memberIds.entries()) {
      const isMe = userId === 'u_me';
      await prisma.chatMember.upsert({
        where: { chatId_userId: { chatId: seed.id, userId } },
        update: {
          pinned: isMe ? Boolean(seed.pinned) : false,
          muted: isMe ? Boolean(seed.muted) : false,
          lastReadAt: isMe ? lastReadAt : null,
        },
        create: {
          chatId: seed.id,
          userId,
          role: index === 0 ? 'ADMIN' : 'MEMBER',
          pinned: isMe ? Boolean(seed.pinned) : false,
          muted: isMe ? Boolean(seed.muted) : false,
          lastReadAt: isMe ? lastReadAt : null,
        },
      });
    }

    // Replace seeded messages so re-running the seed stays deterministic.
    await prisma.message.deleteMany({ where: { chatId: seed.id } });

    for (const [index, message] of messages.entries()) {
      const senderId =
        message.sender === 'me'
          ? 'u_me'
          : memberIds.find((id) => id !== 'u_me');
      const createdAt = createdAtFor(index);

      const created = await prisma.message.create({
        data: {
          chatId: seed.id,
          senderId,
          type: message.type ?? 'TEXT',
          text: message.text,
          status: message.status ?? 'READ',
          imageUrl: message.imageUrl,
          voiceUrl: message.voiceSec
            ? `https://cdn.Eco.app/voice/${seed.id}-${index}.m4a`
            : undefined,
          durationSec: message.voiceSec,
          createdAt,
        },
      });

      if (message.reaction) {
        await prisma.reaction.create({
          data: {
            messageId: created.id,
            userId: senderId === 'u_me' ? memberIds[1] : 'u_me',
            emoji: message.reaction,
          },
        });
      }
    }

    await prisma.chat.update({
      where: { id: seed.id },
      data: { updatedAt: new Date(base) },
    });
  }
  console.log(`💬 ${CHATS.length} chats with messages`);

  for (const product of PRODUCTS) {
    await prisma.product.upsert({
      where: { id: product.id },
      update: product,
      create: { ...product, currency: 'USD' },
    });
  }
  console.log(`🛒 ${PRODUCTS.length} products`);

  for (const campaign of CAMPAIGNS) {
    await prisma.campaign.upsert({
      where: { id: campaign.id },
      update: campaign,
      create: campaign,
    });
  }
  console.log(`📣 ${CAMPAIGNS.length} campaigns`);

  await prisma.story.deleteMany({});
  for (const story of STORIES) {
    await prisma.story.create({
      data: {
        id: story.id,
        authorId: story.authorId,
        imageUrl: story.imageUrl,
        caption: story.caption,
        live: story.live,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
  }
  console.log(`📸 ${STORIES.length} stories`);

  await prisma.reel.deleteMany({});
  for (const reel of REELS) {
    await prisma.reel.create({ data: reel });
  }
  console.log(`🎬 ${REELS.length} reels`);

  console.log('✅ Seed complete');
}

main()
  .catch((error) => {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
