import {
  IsIn,
  IsInt,
  IsString,
  Length,
  Min,
  Max,
  IsOptional,
} from 'class-validator'
import { Transform, Type } from 'class-transformer'

export const REVIEW_DECISIONS = [
  'accepted',
  'correction_required',
  'unreadable',
] as const
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number]
export class ReviewDecisionDto {
  @IsIn(REVIEW_DECISIONS) decision: ReviewDecision
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(10, 2000)
  reason: string
  @IsInt() @Min(0) expectedRevision: number
}
export class ReviewQueueDto {
  @IsOptional() @IsIn(['review_requested', ...REVIEW_DECISIONS]) stage?: string
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000) page?: number
}
