import os
import uvicorn

if __name__ == "__main__":
    # PORT is provided by the host (Railway/Render); defaults to 8000 locally.
    port = int(os.environ.get("PORT", 8000))
    reload = os.environ.get("RELOAD", "true").lower() == "true"
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=reload)
