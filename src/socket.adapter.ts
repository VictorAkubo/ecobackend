import { IoAdapter } from '@nestjs/platform-socket.io';

export class WsAdapter extends IoAdapter {
  createIOServer(port: number, options?: any) {
    return super.createIOServer(port, options);
  }
}