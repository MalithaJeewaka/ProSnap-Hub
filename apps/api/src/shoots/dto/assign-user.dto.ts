import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class AssignUserDto {
  @IsUUID()
  @IsNotEmpty()
  userId: string;

  @IsString()
  @IsNotEmpty()
  role: string;
}
