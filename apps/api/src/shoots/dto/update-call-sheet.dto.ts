import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class UpdateCallSheetDto {
  @IsBoolean()
  callSheetEnabled: boolean;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(1000)
  locationMapUrl?: string | null;

  @Transform(({ value }) => (value === '' ? null : value))
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  callSheetNotes?: string | null;
}
