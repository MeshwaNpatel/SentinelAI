from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes.dispatch import router as dispatch_router
from app.api.routes.triage import router as triage_router
from app.api.routes.voice_sonic import router as voice_sonic_router
from app.api.router import api_router

app = FastAPI(
    title="SentinelAI Backend",
    description="Backend API for SentinelAI emergency response platform",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
app.include_router(dispatch_router)
app.include_router(triage_router)
app.include_router(voice_sonic_router)


@app.get("/")
def root():
    return {
        "message": "SentinelAI backend is running",
        "docs": "/docs",
    }