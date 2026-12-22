import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Header,
} from "@nestjs/common";
import {
  IsIn,
  IsString,
  MaxLength,
  MinLength,
  Equals,
  IsBoolean,
  IsUUID,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
} from "class-validator";
import { JwtAuthGuard } from "../../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { User } from "../users/entities/user.entity";
import { KnowledgeService } from "./knowledge.service";
import { knowledgeRoute } from "./knowledge.routing";
export class KnowledgeConsentDto {
  @IsBoolean() @Equals(true) acknowledgeLocalIndexing: boolean;
}
export class KnowledgeQueryDto {
  @IsString() @MinLength(1) @MaxLength(300) query: string;
  @IsIn(["keyword", "vector", "hybrid"]) mode: "keyword" | "vector" | "hybrid";
  @IsIn(["future-sop", "future-interview"]) purpose:
    "future-sop" | "future-interview";
}
export class KnowledgeContextDto extends KnowledgeQueryDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @IsUUID("4", { each: true })
  documents: string[];
}
@UseGuards(JwtAuthGuard)
@Controller("knowledge")
export class KnowledgeContextController {
  constructor(private readonly knowledge: KnowledgeService) {}
  @Post("context") @Header("Cache-Control", "no-store") context(
    @CurrentUser() u: User,
    @Body() body: KnowledgeContextDto,
  ) {
    return this.knowledge.context(u, body.documents, body);
  }
  @Get("sources/:domain/:id") @Header("Cache-Control", "no-store") source(
    @Param("domain") domain: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.knowledge.publicSource(domain, id);
  }
}
@UseGuards(JwtAuthGuard)
@Controller("documents/:id/knowledge")
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}
  @Get() @Header("Cache-Control", "no-store") status(
    @CurrentUser() u: User,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.knowledge.status(u, id);
  }
  @Post("route") @Header("Cache-Control", "no-store") async route(
    @CurrentUser() u: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: KnowledgeQueryDto,
  ) {
    await this.knowledge.status(u, id);
    return knowledgeRoute("student-private", body.query);
  }
  @Post("authorize") @Header("Cache-Control", "no-store") authorize(
    @CurrentUser() u: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() _body: KnowledgeConsentDto,
  ) {
    return this.knowledge.authorize(u, id);
  }
  @Post("revoke") @Header("Cache-Control", "no-store") revoke(
    @CurrentUser() u: User,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.knowledge.revoke(u, id);
  }
  @Post("index") @Header("Cache-Control", "no-store") index(
    @CurrentUser() u: User,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.knowledge.enqueue(u, id);
  }
  @Post("retrieve") @Header("Cache-Control", "no-store") retrieve(
    @CurrentUser() u: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: KnowledgeQueryDto,
  ) {
    return this.knowledge.retrieve(u, id, body);
  }
  @Get("exact/:result/:key") @Header("Cache-Control", "no-store") exact(
    @CurrentUser() u: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("result", ParseUUIDPipe) result: string,
    @Param("key") key: string,
  ) {
    return this.knowledge.exact(u, id, result, key);
  }
}
