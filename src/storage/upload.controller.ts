import {
  Controller,
  Post,
  Query,
  Req,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import type { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { R2Service } from './r2.service';

const execFileAsync = promisify(execFile);

@Controller('api/upload')
export class UploadController {
  constructor(private readonly r2: R2Service) {}

  @Post('voice')
  @UseInterceptors(FileInterceptor('file'))
  async uploadVoice(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const allowedTypes = [
      'audio/m4a',
      'audio/mp4',
      'audio/aac',
      'audio/x-m4a',
      'audio/mp3',
      'audio/mpeg',
      'audio/wav',
      'audio/webm',
    ];
    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        'Invalid audio format. Use M4A, MP3, WAV, or WebM.',
      );
    }

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      throw new BadRequestException('File too large. Maximum 10MB.');
    }

    const extByMime: Record<string, string> = {
      'audio/m4a': 'm4a',
      'audio/mp4': 'm4a',
      'audio/x-m4a': 'm4a',
      'audio/aac': 'aac',
      'audio/mp3': 'mp3',
      'audio/mpeg': 'mp3',
      'audio/wav': 'wav',
      'audio/webm': 'webm',
    };
    const ext = extByMime[file.mimetype] ?? 'm4a';

    const key = `voice/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const url = await this.r2.upload(key, file.buffer, file.mimetype, baseUrl);

    return { url, key };
  }

  @Post('media')
  @UseInterceptors(FileInterceptor('file'))
  async uploadMedia(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
    @Query('trimStart') trimStart?: string,
    @Query('trimDuration') trimDuration?: string,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const extByMime: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/heic': 'heic',
      'video/mp4': 'mp4',
      'video/quicktime': 'mov',
      'video/webm': 'webm',
      'video/3gpp': '3gp',
    };

    const ext = extByMime[file.mimetype];
    if (!ext) {
      throw new BadRequestException(
        'Invalid media format. Use JPG, PNG, WEBP, MP4, or MOV.',
      );
    }

    const maxSize = 25 * 1024 * 1024; // 25MB
    if (file.size > maxSize) {
      throw new BadRequestException('File too large. Maximum 25MB.');
    }

    let bufferToUpload = file.buffer;
    const startSec = Number.parseFloat(trimStart ?? '');
    const durSec = Number.parseFloat(trimDuration ?? '');
    const isVideo = file.mimetype.startsWith('video/');

    // Trim video with ffmpeg if available on the server
    if (
      isVideo &&
      Number.isFinite(durSec) &&
      durSec > 0 &&
      durSec <= 30
    ) {
      const safeStart = Number.isFinite(startSec) && startSec >= 0 ? startSec : 0;
      const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const inPath = join(tmpdir(), `in-${stamp}.${ext}`);
      const outPath = join(tmpdir(), `out-${stamp}.${ext}`);

      try {
        await fs.writeFile(inPath, file.buffer);
        await execFileAsync('ffmpeg', [
          '-y',
          '-ss',
          String(safeStart),
          '-i',
          inPath,
          '-t',
          String(durSec),
          '-c',
          'copy',
          outPath,
        ]);
        bufferToUpload = await fs.readFile(outPath);
      } catch {
        // Fallback to original buffer if ffmpeg is unavailable on host
      } finally {
        await fs.unlink(inPath).catch(() => undefined);
        await fs.unlink(outPath).catch(() => undefined);
      }
    }

    const key = `media/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const url = await this.r2.upload(key, bufferToUpload, file.mimetype, baseUrl);

    return { url, key };
  }
}