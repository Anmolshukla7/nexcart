# NexCart — Full-Stack E-Commerce Platform

A production-ready full-stack e-commerce web application built with **Spring Boot 3 (Java 17+)**, **MySQL**, **JWT Security**, **Razorpay Payment Gateway**, and **React 18 + Vite + Tailwind CSS**.

## Project Structure

```
e_commerce_springboot/
├── backend/                  # Spring Boot 3.5.x Maven project
│   ├── src/main/java/com/ecommerce/
│   │   ├── config/           # SecurityConfig, OpenApiConfig, WebConfig, DataSeeder
│   │   ├── controller/       # REST Controllers (Storefront + Admin + Payments)
│   │   ├── dto/              # Validated Request & Response DTOs
│   │   ├── entity/           # JPA Entities & Enums (MySQL + PostgreSQL compatible)
│   │   ├── exception/        # GlobalExceptionHandler (@RestControllerAdvice) & ApiError
│   │   ├── mapper/           # EntityMapper (entities never exposed directly)
│   │   ├── repository/       # Spring Data JPA Repositories & Specifications
│   │   ├── security/         # JWT Token Provider, Filter, CustomUserDetailsService
│   │   └── service/          # Service Interfaces & Implementations
│   └── src/main/resources/
│       ├── application.properties
│       ├── application-dev.properties
│       └── application-prod.properties
└── frontend/                 # React 18 + Vite + Tailwind CSS SPA
    └── src/
        ├── api/              # Axios client with JWT refresh-token interceptor
        ├── components/       # ProtectedRoute, ProductCard, Navbar, Footer, Skeletons
        ├── context/          # AuthContext, CartContext, ThemeContext
        ├── layouts/          # StoreLayout & AdminLayout (/admin)
        ├── pages/            # Storefront & Admin Panel pages
        └── utils/            # Formatters & Razorpay Checkout loader
```

## Quick Start

### 1. Environment Variables
Copy `.env.example` to `.env` (gitignored) or export your environment variables before starting the backend:
- `DB_USERNAME` & `DB_PASSWORD` (MySQL credentials in dev; full `DB_URL` in prod)
- `JWT_SECRET` (strong secret for signing JWT access & refresh tokens)
- `APP_ADMIN_EMAIL` & `APP_ADMIN_PASSWORD` (default admin account seeded on first startup)
- `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` (required for Razorpay order creation & verification)
- `RAZORPAY_WEBHOOK_SECRET` (required for `/api/payments/webhook`)
- Optional Cloudinary switch: `STORAGE_PROVIDER=cloudinary`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (defaults to `local` disk storage under `/uploads`).

### 2. Run Backend (Spring Boot)
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```
- Backend runs on `http://localhost:8080`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Default Admin: seeded from `APP_ADMIN_EMAIL` and `APP_ADMIN_PASSWORD` in `.env`.

### 3. Run Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
- Frontend runs on `http://localhost:5173` (proxies `/api` and `/uploads` to `http://localhost:8080`).

### 4. Run Backend Tests
```powershell
cd backend
.\mvnw.cmd test
```
