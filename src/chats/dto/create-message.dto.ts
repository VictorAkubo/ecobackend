import { IsEnum, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { MessageType } from '@prisma/client';

export class CreateMessageDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  text?: string;

  @IsOptional()
  @IsString()
  senderId?: string;

  /** Client-generated id used to make retries idempotent. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  clientId?: string;

  @IsOptional()
  @IsEnum(MessageType)
  type?: MessageType;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsString()
  voiceUrl?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  durationSec?: number;
}
