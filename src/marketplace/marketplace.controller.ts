import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CreateCampaignDto, CreateProductDto } from './dto/create-listing.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { MarketplaceService } from './marketplace.service';

@Controller('api')
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  @Get('products')
  getProducts(@Query('category') category?: string) {
    return this.marketplaceService.getProducts(category);
  }

  @Get('products/:id')
  getProduct(@Param('id') id: string) {
    return this.marketplaceService.getProduct(id);
  }

  @Post('products')
  createProduct(@Body() dto: CreateProductDto) {
    return this.marketplaceService.createProduct(dto);
  }

  @Get('orders')
  getOrders(@Query('userId') userId = '') {
    return this.marketplaceService.getOrders(userId);
  }

  @Post('orders')
  createOrder(@Body() dto: CreateOrderDto) {
    return this.marketplaceService.createOrder(dto);
  }

  @Get('categories')
  getCategories() {
    return this.marketplaceService.getCategories();
  }

  @Get('campaigns')
  getCampaigns() {
    return this.marketplaceService.getCampaigns();
  }

  @Post('campaigns')
  createCampaign(@Body() dto: CreateCampaignDto) {
    return this.marketplaceService.createCampaign(dto);
  }

  @Get('sellers')
  getSellers() {
    return this.marketplaceService.getSellers();
  }
}
