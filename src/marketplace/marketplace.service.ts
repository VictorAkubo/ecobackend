import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Campaign, Order, OrderItem, Product, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCampaignDto, CreateProductDto } from './dto/create-listing.dto';
import { CreateOrderDto } from './dto/create-order.dto';

type ProductWithSeller = Product & { seller: User };
type CampaignWithAdvertiser = Campaign & { advertiser: User | null };
type OrderWithItems = Order & {
  items: (OrderItem & { product: ProductWithSeller })[];
};

@Injectable()
export class MarketplaceService {
  constructor(private readonly prisma: PrismaService) {}

  async getProducts(category?: string) {
    const products = await this.prisma.product.findMany({
      where: category && category !== 'All' ? { category } : undefined,
      orderBy: [{ rating: 'desc' }, { createdAt: 'desc' }],
      include: { seller: true },
    });

    return { products: products.map(toProduct) };
  }

  async getProduct(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { seller: true },
    });

    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }

    return { product: toProduct(product) };
  }

  async getCategories() {
    const groups = await this.prisma.product.groupBy({
      by: ['category'],
      orderBy: { category: 'asc' },
    });

    return { categories: ['All', ...groups.map((group) => group.category)] };
  }

  async getCampaigns() {
    const campaigns = await this.prisma.campaign.findMany({
      where: { active: true },
      orderBy: { createdAt: 'asc' },
      include: { advertiser: true },
    });

    return {
      campaigns: campaigns.map((campaign, index) => ({
        ...toCampaign(campaign),
        accent: index === 0,
      })),
    };
  }

  async getSellers() {
    const sellers = await this.prisma.user.findMany({
      where: { isSeller: true },
      include: {
        products: { select: { rating: true, reviews: true } },
        _count: { select: { products: true } },
      },
      orderBy: { name: 'asc' },
    });

    return {
      sellers: sellers.map((seller) => {
        const ratings = seller.products.map((product) => product.rating);
        const rating = ratings.length
          ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length
          : 0;
        const reviews = seller.products.reduce(
          (sum, product) => sum + product.reviews,
          0,
        );

        return {
          id: seller.id,
          name: seller.name,
          avatar: seller.avatarUrl ?? '',
          rating: rating.toFixed(1),
          sales: compactNumber(reviews),
          products: seller._count.products,
          verified: seller.verified,
        };
      }),
    };
  }

  async createProduct(dto: CreateProductDto) {
    const product = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: dto.sellerId },
        data: { isSeller: true },
      });

      return tx.product.create({
        data: {
          name: dto.name,
          description: dto.description,
          price: dto.price,
          currency: dto.currency ?? 'USD',
          category: dto.category,
          imageUrl: dto.imageUrl,
          stock: dto.stock ?? 10,
          sellerId: dto.sellerId,
        },
        include: { seller: true },
      });
    });

    return { product: toProduct(product) };
  }

  async createOrder(dto: CreateOrderDto) {
    const order = await this.prisma.$transaction(async (tx) => {
      const productIds = [...new Set(dto.items.map((item) => item.productId))];
      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
      });
      const productMap = new Map(products.map((p) => [p.id, p]));

      let totalAmount = 0;
      let currency = 'USD';

      const lineItems: {
        productId: string;
        quantity: number;
        unitPrice: number;
      }[] = [];

      for (const item of dto.items) {
        const product = productMap.get(item.productId);
        if (!product) {
          throw new NotFoundException(`Product ${item.productId} not found`);
        }

        if (product.stock > 0 && product.stock < item.quantity) {
          throw new BadRequestException(
            `Only ${product.stock} left in stock for ${product.name}`,
          );
        }

        if (product.stock > 0) {
          await tx.product.update({
            where: { id: product.id },
            data: { stock: { decrement: item.quantity } },
          });
        }

        const unitPrice = Number(product.price);
        currency = product.currency;
        totalAmount += unitPrice * item.quantity;
        lineItems.push({
          productId: product.id,
          quantity: item.quantity,
          unitPrice,
        });
      }

      return tx.order.create({
        data: {
          buyerId: dto.buyerId,
          totalAmount,
          currency,
          shippingAddress: dto.shippingAddress?.trim() || null,
          note: dto.note?.trim() || null,
          items: { create: lineItems },
        },
        include: {
          items: {
            include: {
              product: { include: { seller: true } },
            },
          },
        },
      });
    });

    return { order: toOrder(order) };
  }

  async getOrders(buyerId: string) {
    if (!buyerId) {
      return { orders: [] };
    }

    const orders = await this.prisma.order.findMany({
      where: { buyerId },
      orderBy: { createdAt: 'desc' },
      include: {
        items: {
          include: {
            product: { include: { seller: true } },
          },
        },
      },
    });

    return { orders: orders.map(toOrder) };
  }

  async createCampaign(dto: CreateCampaignDto) {
    const campaign = await this.prisma.campaign.create({
      data: {
        title: dto.title,
        subtitle: dto.subtitle,
        tag: dto.tag ?? 'Sponsored · Eco',
        cta: dto.cta ?? 'Learn more',
        imageUrl: dto.imageUrl,
        advertiserId: dto.advertiserId,
      },
      include: { advertiser: true },
    });

    return { campaign: { ...toCampaign(campaign), accent: false } };
  }
}

function formatCurrency(amount: number, currency: string): string {
  const symbol = currency === 'NGN' ? '₦' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  return `${symbol}${amount.toFixed(2)}`;
}

function toProduct(product: ProductWithSeller) {
  return {
    id: product.id,
    name: product.name,
    description: product.description ?? '',
    price: formatCurrency(Number(product.price), product.currency),
    priceValue: Number(product.price),
    currency: product.currency,
    seller: product.seller.name,
    sellerId: product.sellerId,
    sellerAvatar: product.seller.avatarUrl ?? '',
    sellerVerified: product.seller.verified,
    sellerHandle: product.seller.handle ?? '',
    category: product.category,
    rating: product.rating.toFixed(1),
    reviews: compactNumber(product.reviews),
    stock: product.stock,
    image: product.imageUrl ?? '',
  };
}

function toOrder(order: OrderWithItems) {
  return {
    id: order.id,
    status: order.status,
    totalAmount: Number(order.totalAmount),
    totalFormatted: formatCurrency(Number(order.totalAmount), order.currency),
    currency: order.currency,
    shippingAddress: order.shippingAddress ?? '',
    note: order.note ?? '',
    createdAt: order.createdAt.toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      unitPriceFormatted: formatCurrency(Number(item.unitPrice), order.currency),
      product: toProduct(item.product),
    })),
  };
}

function toCampaign(campaign: CampaignWithAdvertiser) {
  return {
    id: campaign.id,
    tag: campaign.tag ?? '',
    title: campaign.title,
    subtitle: campaign.subtitle ?? '',
    cta: campaign.cta ?? 'Learn more',
    image: campaign.imageUrl ?? '',
    advertiser: campaign.advertiser?.name ?? null,
    advertiserId: campaign.advertiserId ?? null,
  };
}

function compactNumber(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(value);
}
