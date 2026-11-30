import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { R2Service } from './r2.service';

@Module({
  providers: [ConfigService, R2Service],
  exports: [R2Service, ConfigService],
})
export class StorageModule {}