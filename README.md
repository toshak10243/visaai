# VisaAI Platform - AI-Powered Student Visa Preparation

Enterprise-grade, end-to-end visa journey management platform built for Indian students planning to study in the UK, Australia, USA, Canada, and New Zealand.

Based on the official **Requirements Document v5.0** (DigiInk Solutions LLP).

---

## 🏛️ System Architecture

- **Frontend:** Next.js 16 (App Router) + Tailwind CSS v4 + Instrument Sans font + Zustand + TanStack Query.
- **Main Backend:** NestJS 12 (TypeScript) + TypeORM + PostgreSQL 16 + Redis 7 + MongoDB 7.
- **AI Microservice:** Python 3.11+ FastAPI + Anthropic Claude API (Sonnet 3.5 & Haiku) + OpenAI Whisper.
- **Reverse Proxy:** Nginx with TLS 1.3 termination, rate limiting, and 10MB upload payload limits.
- **Containerization:** Docker & Docker Compose.

---

## 🚀 Quick Start (Development)

### 1. Start Infrastructure (Databases & Cache)
```bash
docker compose -f docker-compose.dev.yml up -d
```
This starts:
- PostgreSQL 16 on `localhost:5432` (`visaai_db`)
- Redis 7 on `localhost:6379`
- MongoDB 7 on `localhost:27017` (`visaai`)

### 2. Start Backend (NestJS)
```bash
cd backend
npm install
npm run start:dev
```
Backend runs on `http://localhost:4000/api/v1`

### 3. Start AI Microservice (FastAPI)
```bash
cd ai-service
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Interactive API docs at `http://localhost:8000/api/v1/docs`

### 4. Start Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:3000`

---

## 📦 Multi-Container Production Build
```bash
docker compose up --build -d
```
Accessible via Nginx on `http://localhost:80`

