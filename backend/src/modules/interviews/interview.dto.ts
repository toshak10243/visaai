import {
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
export class StartInterviewDto {
  @IsIn(['CA', 'AU', 'DE']) country: 'CA' | 'AU' | 'DE';
  @IsIn(['ai', 'practice']) mode: 'ai' | 'practice';
  @IsBoolean() externalAiConsent: boolean;
}
export class AnswerInterviewDto {
  @IsUUID('4') requestId: string;
  @IsInt() @Min(0) @Max(16) revision: number;
  @IsString() @MinLength(1) @MaxLength(4000) answer: string;
}
