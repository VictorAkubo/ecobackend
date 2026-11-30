import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(50)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
    message:
      'Password must contain at least 8 characters, one uppercase, one lowercase, one number, and one special character',
  })
  password: string;

  @IsString()
  @MinLength(3)
  @MaxLength(30)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: 'Username can only contain letters, numbers, and underscores',
  })
  username: string;

  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name: string;

  /**
   * Required: Eco matches people by phone number (like WhatsApp), so every
   * account needs one. Spaces, dashes and brackets are stripped by the service
   * and the number is stored in E.164 form.
   */
  @IsString()
  @MinLength(7)
  @MaxLength(20)
  @Matches(/^\+?[\d\s().-]{6,19}$/, {
    message: 'Enter a valid phone number, including the country code',
  })
  phone: string;
}
