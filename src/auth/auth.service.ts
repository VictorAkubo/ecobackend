import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private readonly ACCESS_TOKEN_EXPIRY = '15m';
  private readonly REFRESH_TOKEN_EXPIRY_DAYS = 30;

  async register(dto: RegisterDto) {
    const normalizedPhone = normalizePhone(dto.phone);
    if (!normalizedPhone) {
      throw new ConflictException('A phone number is required');
    }

    // Check if user exists. Phone may be stored with or without the leading
    // "+" from older records, so match both forms.
    const phoneVariants = phoneVariantsFor(normalizedPhone);
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: dto.email },
          { handle: dto.username },
          { phone: { in: phoneVariants } },
        ],
      },
    });

    if (existing) {
      if (existing.email === dto.email) {
        throw new ConflictException('Email already registered');
      }
      if (existing.handle === dto.username) {
        throw new ConflictException('Username already taken');
      }
      throw new ConflictException('Phone number already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(dto.password, 12);

    // Create user
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        handle: dto.username,
        password: passwordHash,
        phone: normalizedPhone,
      },
    });

    // Generate tokens
    const tokens = await this.generateTokens(user.id);

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async login(dto: LoginDto) {
    // Find user by email or phone
    let user;
    if (dto.email) {
      user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    } else if (dto.phone) {
      const normalizedPhone = normalizePhone(dto.phone);
      user = await this.prisma.user.findFirst({
        where: { phone: { in: phoneVariantsFor(normalizedPhone) } },
      });
    } else {
      throw new UnauthorizedException('Email or phone required');
    }

    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.generateTokens(user.id);

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async refresh(refreshToken: string) {
    // Since tokens are stored as bcrypt hashes, we need to compare against all valid tokens
    const candidates = await this.prisma.refreshToken.findMany({
      where: {
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    let stored: (typeof candidates)[0] | null = null;
    for (const candidate of candidates) {
      const match = await bcrypt.compare(refreshToken, candidate.token);
      if (match) {
        stored = candidate;
        break;
      }
    }

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Rotate refresh token
    await this.prisma.refreshToken.delete({ where: { id: stored.id } });
    const tokens = await this.generateTokens(stored.userId);

    return {
      user: this.sanitizeUser(stored.user),
      ...tokens,
    };
  }

  async logout(refreshToken: string) {
    const candidates = await this.prisma.refreshToken.findMany({
      where: { expiresAt: { gt: new Date() } },
    });

    for (const candidate of candidates) {
      const match = await bcrypt.compare(refreshToken, candidate.token);
      if (match) {
        await this.prisma.refreshToken.delete({ where: { id: candidate.id } });
        break;
      }
    }
    return { success: true };
  }

  async logoutAll(userId: string) {
    await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });
    return { success: true };
  }

  async validateUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return this.sanitizeUser(user);
  }

  private async generateTokens(userId: string) {
    const accessToken = this.jwtService.sign(
      { sub: userId, type: 'access' },
      { expiresIn: this.ACCESS_TOKEN_EXPIRY },
    );

    const refreshToken = this.jwtService.sign(
      { sub: userId, type: 'refresh' },
      { expiresIn: `${this.REFRESH_TOKEN_EXPIRY_DAYS}d` },
    );

    // Store refresh token hash
    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await this.prisma.refreshToken.create({
      data: {
        token: refreshTokenHash,
        userId,
        expiresAt: new Date(Date.now() + this.REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000),
      },
    });

    return { accessToken, refreshToken };
  }

  private sanitizeUser(user: { id: string; email: string; name: string; handle: string | null; avatarUrl: string | null; bio: string | null; phone: string | null; isSeller: boolean; business: boolean; verified: boolean; followers: number; following: number; likes: number }) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      handle: user.handle ?? '',
      avatarUrl: user.avatarUrl ?? '',
      bio: user.bio ?? '',
      phone: user.phone ?? '',
      isSeller: user.isSeller,
      business: user.business,
      verified: user.verified,
      followers: user.followers,
      following: user.following,
      likes: user.likes,
    };
  }
}

/**
 * Turn whatever the user typed into an E.164-ish number.
 *
 * Accepts "+1 (555) 123-4567", "15551234567" and the common 10-digit US form.
 * The returned value always starts with "+" so registration and login agree
 * with the format used for contact matching.
 */
function normalizePhone(input: string): string {
  const digits = (input ?? '').replace(/[^\d]/g, '');
  if (!digits) return '';

  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return `+${digits}`;
}

/** Old rows may store the number without the leading "+". */
function phoneVariantsFor(normalized: string): string[] {
  const bare = normalized.replace(/^\+/, '');
  return normalized === bare ? [normalized] : [normalized, bare];
}