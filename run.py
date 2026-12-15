
import uvicorn

print("\n========================================")
print("     GoTec.AI PROACTIVE ASSISTANT")
print("========================================")
print("API Home:     http://127.0.0.1:8000")
print("API Docs:     http://127.0.0.1:8000/docs")
print("Health Check: http://127.0.0.1:8000/health")
print("========================================\n")

uvicorn.run("main:app", host="127.0.0.1", port=8000)
