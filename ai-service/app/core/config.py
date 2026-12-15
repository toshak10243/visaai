from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    PROJECT_NAME: str = "AbroadOS - AI Microservice"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Environment
    ENVIRONMENT: str = "development"
    PORT: int = 8000
    OCR_SERVICE_KEY: Optional[str] = None
    OCR_ENABLED: bool = True
    OCR_DEFAULT_ENGINE: str = 'rapidocr'
    OCR_PADDLE_LANGUAGE: str = 'en'
    OCR_MAX_PAGES: int = 50
    OCR_MAX_RENDER_PIXELS: int = 12000000
    OCR_MAX_TOTAL_PIXELS: int = 120000000
    OCR_JOB_TIMEOUT_SECONDS: int = 180
    OCR_WORKER_CONCURRENCY: int = 1
    OCR_AI_FALLBACK_ENABLED: bool = False
    OCR_SECONDARY_ENABLED: bool = False
    OCR_SECONDARY_URL: str = 'http://127.0.0.1:8001'
    OCR_SECONDARY_HINDI_URL: str = 'http://127.0.0.1:8002'
    
    # Anthropic Claude API
    ANTHROPIC_API_KEY: Optional[str] = None
    CLAUDE_SONNET_MODEL: str = "claude-3-5-sonnet-20241022"
    CLAUDE_HAIKU_MODEL: str = "claude-3-5-haiku-20241022"
    
    # OpenAI Whisper API
    OPENAI_API_KEY: Optional[str] = None
    INTERVIEW_AI_ENABLED: bool = False
    INTERVIEW_MODEL: Optional[str] = None
    
    # Redis
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_PASSWORD: Optional[str] = None

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()

