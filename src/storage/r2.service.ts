import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';

function isValidEndpoint(value?: string): value is string {
  if (!value || value.includes('<') || value.toLowerCase().includes('your')) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

@Injectable()
export class R2Service implements OnModuleInit {
  private s3: S3Client | null = null;
  private bucket: string;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    this.bucket = this.configService.get<string>('R2_BUCKET') || 'Eco-storage';
    const endpoint = this.configService.get<string>('R2_ENDPOINT');
    const accessKeyId = this.configService.get<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('R2_SECRET_ACCESS_KEY');

    if (
      isValidEndpoint(endpoint) &&
      accessKeyId &&
      !accessKeyId.includes('<') &&
      secretAccessKey &&
      !secretAccessKey.includes('<')
    ) {
      this.s3 = new S3Client({
        endpoint,
        region: this.configService.get<string>('R2_REGION') || 'auto',
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
    }
  }

  /** Upload a file buffer to R2 (or local ./uploads fallback when R2 is not configured) */
  async upload(
    key: string,
    buffer: Buffer,
    contentType: string,
    fallbackBaseUrl?: string,
  ): Promise<string> {
    if (!this.s3) {
      const dest = join(process.cwd(), 'uploads', key);
      await fs.mkdir(dirname(dest), { recursive: true });
      await fs.writeFile(dest, buffer);
      const base = (fallbackBaseUrl || `http://localhost:${process.env.PORT || 3999}`).replace(/\/$/, '');
      return `${base}/uploads/${key}`;
    }

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    });
    await this.s3.send(command);

    // Return public URL (configured via Route53 DNS or direct R2 endpoint)
    return `https://${this.bucket}.r2.cloudflarestorage.com/${key}`;
  }

  /** Generate a presigned URL for downloading */
  async getPresignedUrl(
    key: string,
    expiresIn: number = 60 * 60 * 24 * 7,
  ): Promise<string> {
    if (!this.s3) {
      return `/uploads/${key}`;
    }
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    return getSignedUrl(this.s3, command, { expiresIn });
  }
}
