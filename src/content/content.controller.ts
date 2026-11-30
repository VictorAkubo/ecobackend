import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ContentService } from './content.service';
import { CreateReelDto } from './dto/create-reel.dto';
import { CreateStoryDto } from './dto/create-story.dto';

@Controller('api')
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  @Get('reels')
  getReels() {
    return this.contentService.getReels();
  }

  @Post('reels')
  createReel(@Body() dto: CreateReelDto) {
    return this.contentService.createReel(dto);
  }

  @Get('stories')
  getStories(@Query('userId') userId?: string) {
    return this.contentService.getStories(userId);
  }

  @Post('stories')
  createStory(@Body() dto: CreateStoryDto) {
    return this.contentService.createStory(dto);
  }
}
