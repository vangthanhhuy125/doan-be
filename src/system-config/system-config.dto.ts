import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsNumber,
  IsArray,
  ValidateNested,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateSystemConfigDto {
  years?: string[];
  academicYears?: string[];
  semesters?: string[];
  classBranches?: string[];
  documents?: string[];
  positions?: string[];
  position_groups?: any[];

  achievements?: {
    academicYear: string;
    image?: string;
    content: string;
  }[];

  formManagers?: {
    user_id: string;
    displayName?: string;
    username?: string;
  }[];

  contact?: {
    address: string;
    email: string;
    fanpage: string;
    introduction?: string;
    mission?: string;
    vocation?: string;
    structure?: string;
    softwareIntro?: string;
  };
}

export class CreateSystemConfigDto {
  @IsNotEmpty()
  @IsString()
  type!: string;

  @IsNotEmpty()
  @IsString()
  name!: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  order?: number;
}

export class UpdatePositionItemDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  order?: number;
}

export class PositionGroupMemberDto {
  @IsNotEmpty()
  @IsString()
  positionId!: string;

  @IsNumber()
  @Min(1)
  order!: number;
}

export class CreatePositionGroupDto {
  @IsNotEmpty({ message: 'Tên nhóm chức danh không được để trống' })
  @IsString()
  name!: string;

  @IsNumber()
  @Min(1)
  order!: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PositionGroupMemberDto)
  items?: PositionGroupMemberDto[];
}

export class UpdatePositionGroupDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  order?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PositionGroupMemberDto)
  items?: PositionGroupMemberDto[];
}