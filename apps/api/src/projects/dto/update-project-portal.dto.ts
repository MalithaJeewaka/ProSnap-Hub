import { IsBoolean } from 'class-validator';

export class UpdateProjectPortalDto {
  @IsBoolean()
  portalEnabled: boolean;
}
