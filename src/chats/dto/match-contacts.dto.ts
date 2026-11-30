import {
  IsArray,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ContactInputDto {
  @IsString()
  @MinLength(1)
  name: string;

  @IsString()
  @MinLength(1)
  phoneNumber: string;
}

export class MatchContactsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContactInputDto)
  contacts: ContactInputDto[];

  /** Signed-in user id, so the user is never matched to their own number. */
  @IsOptional()
  @IsString()
  userId?: string;
}