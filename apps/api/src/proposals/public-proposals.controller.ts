import { Body, Controller, Get, Ip, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { AcceptProposalDto } from './dto/proposal.dto';
import { ProposalsService } from './proposals.service';

@Controller('public/proposals')
export class PublicProposalsController {
  constructor(private readonly proposalsService: ProposalsService) {}

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':token')
  getPublicProposal(@Param('token') token: string) {
    return this.proposalsService.getPublicProposal(token);
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post(':token/accept')
  acceptPublicProposal(
    @Param('token') token: string,
    @Body() dto: AcceptProposalDto,
    @Ip() ip: string,
  ) {
    return this.proposalsService.acceptPublicProposal(token, dto, ip);
  }
}
