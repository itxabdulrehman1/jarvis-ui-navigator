from fastapi import FastAPI, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import gemini_agent
from browser_env import browser_env

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class NavigateRequest(BaseModel):
    url: str
    userCommand: str

# Global State bridging React and Python
agent_state = {
    "logs": [],
    "screenshot": "",
    "is_running": False,
    "waiting_for_user": False,
    "final_report": None
}

def add_log(msg: str):
    agent_state["logs"].append(msg)
    print(f"[Agent] {msg}")

def set_screenshot(b64: str):
    agent_state["screenshot"] = b64

def check_running():
    return agent_state["is_running"]

def trigger_yield():
    agent_state["waiting_for_user"] = True

def is_waiting_for_user():
    return agent_state["waiting_for_user"]

def set_final_report(msg: str):
    agent_state["final_report"] = msg

def start_agent_task(url: str, command: str):
    agent_state["is_running"] = True
    agent_state["waiting_for_user"] = False
    agent_state["final_report"] = None
    agent_state["logs"] = ["Agent initialized Isolated Playwright Sandbox..."]
    
    try:
        # Vision + DOM Loop
        gemini_agent.visual_navigation_loop(
            url, 
            command, 
            add_log, 
            set_screenshot, 
            check_running,
            trigger_yield,
            is_waiting_for_user,
            set_final_report
        )
        
    finally:
        browser_env.close_context()
        agent_state["is_running"] = False
        agent_state["waiting_for_user"] = False
        add_log("Agent execution loop terminated.")


@app.post("/api/agent/navigate")
def navigate(req: NavigateRequest, background_tasks: BackgroundTasks):
    if agent_state["is_running"]:
        return {"success": False, "error": "Agent is already running."}
        
    background_tasks.add_task(start_agent_task, req.url, req.userCommand)
    return {"success": True, "message": "Isolated Sandbox Engine engaged."}

@app.get("/api/agent/status")
def status():
    # Format logs to perfectly match App.jsx expectations
    formatted_logs = [{"id": i, "text": t, "type": "system"} for i, t in enumerate(agent_state["logs"])]
    
    has_logs = len(agent_state["logs"]) > 0
    recent_log = str(agent_state["logs"][-1]).lower() if has_logs else ""
    is_complete = not agent_state["is_running"] and has_logs and ("complete" in recent_log or "terminated" in recent_log)
    
    return {
        "logs": formatted_logs,
        "isActive": agent_state["is_running"], 
        "isPaused": agent_state["waiting_for_user"],
        "isComplete": is_complete,
        "finalReport": agent_state["final_report"]
    }

@app.post("/api/agent/stop")
def stop():
    agent_state["is_running"] = False
    agent_state["waiting_for_user"] = False
    add_log("Manual abort triggered. Stopping loop.")
    return {"success": True}

@app.post("/api/agent/resume")
def resume():
    if agent_state["waiting_for_user"]:
        agent_state["waiting_for_user"] = False
        add_log("Human-in-the-Loop Resume triggered. Resuming logic loop.")
        return {"success": True}
    return {"success": False, "error": "Agent is not currently yielding."}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=5000, reload=True)
