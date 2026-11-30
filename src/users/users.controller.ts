import { Controller, Get, Param, Query } from '@nestjs/common';
import { UsersService } from './users.service';

@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  getUsers(
    @Query('q') q?: string,
    @Query('viewerId') viewerId?: string,
    @Query('excludeId') excludeId?: string,
  ) {
    return this.usersService.getUsers(q, viewerId ?? excludeId);
  }

  @Get(':id')
  getUser(@Param('id') id: string) {
    return this.usersService.getUser(id);
  }
}
