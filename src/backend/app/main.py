from fastapi import FastAPI

app = FastAPI(title="匠つむぎ API")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}
