import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from observability import RequestLogMiddleware, configure_logging, router as health_router
from routers import auth, budgets, expenses, imports, insights, receipts, recurring

Base.metadata.create_all(bind=engine)
configure_logging()

app = FastAPI(title="Expense Management Platform API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Total-Count", "X-Total-Amount", "X-Request-ID"],
)

# added last so it runs first and also times CORS handling
app.add_middleware(RequestLogMiddleware)

for r in (auth, expenses, budgets, insights, recurring, imports, receipts):
    app.include_router(r.router)
app.include_router(health_router)


@app.get("/")
def root():
    return {"status": "ok", "message": "Expense Manager API"}
