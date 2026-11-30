import { IsOptional, IsString, MinLength } from 'class-validator';

export class CreateReelDto {
  @IsString()
  @MinLength(1)
  authorId: string;

  @IsString()
  @MinLength(1)
  imageUrl: string;

  @IsOptional()
  @IsString()
  videoUrl?: string;

  @IsOptional()
  @IsString()
  caption?: string;

  @IsOptional()
  @IsString()
  productId?: string;
}
