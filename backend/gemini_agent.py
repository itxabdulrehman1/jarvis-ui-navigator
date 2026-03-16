import json
import base64
import time
import traceback
import firebase_admin
from firebase_admin import credentials, firestore
from datetime import datetime
from google import genai
from google.genai import types
from browser_env import browser_env
from dotenv import load_dotenv

load_dotenv()

client = genai.Client()

try:
    cred = credentials.Certificate("firebase-key.json")
    firebase_admin.initialize_app(cred)
    db = firestore.client()
    print("Google Cloud Firestore connected successfully.")
except Exception as e:
    print(f"Failed to connect to Google Cloud: {e}")
    db = None

def log_to_cloud(action, details):
    if db is None:
        return
    try:
        doc_ref = db.collection('agent_logs').document()
        doc_ref.set({
            'timestamp': datetime.utcnow(),
            'action': action,
            'details': str(details)
        })
    except Exception as e:
        print(f"Cloud logging failed: {e}")

def visual_navigation_loop(url: str, goal: str, add_log, set_screenshot, check_running, trigger_yield, is_waiting_for_user, set_final_report):
    """The core unified DOM + Vision loop with Yield support."""
    try:
        add_log(f"Navigating to {url}")
        browser_env.go_to_url(url)
        time.sleep(2) # Give UI a moment to lock
        
        loop_count = 0
        while check_running() and loop_count < 20:
            if is_waiting_for_user():
                time.sleep(1)
                continue
                
            loop_count += 1
            b64_img = browser_env.take_viewport_screenshot()
            if b64_img:
                set_screenshot(b64_img)
                
            scraped_json = browser_env.scrape_interactables()
            
            prompt = f"""
            User Goal: "{goal}".
            You are a UI Navigator agent inside an isolated Playwright browser.
            Here is the categorized text of clickable elements on the page currently:
            {scraped_json[:2000]}
            
            Attached is the screenshot.
            Output JSON ONLY with one of these actions:
            {{ "action": "click", "target_text": "Exact text of button/link to click" }}
            {{ "action": "type", "target_text": "Text of the input field", "input_value": "Text to type" }}
            {{ "action": "scroll" }}
            {{ "action": "back" }}
            {{ "action": "yield", "reason": "Reason for human intervention (e.g., CAPTCHA, complex form, finished)" }}
            {{ "action": "complete", "message": "Mission report answering the user's goal based on visual/DOM evidence" }}
            
            If the user's goal is to find information (e.g., 'What programs are offered?'), and that information is now visible on the screen or in the scraped DOM, you MUST output {{"action": "complete", "message": "Here are the programs: BS Computer Science..."}}. The message should concisely answer the user's prompt based on the visual/DOM evidence.
            """
            
            contents_payload = [prompt]
            if b64_img:
                contents_payload.append(types.Part.from_bytes(data=base64.b64decode(b64_img), mime_type='image/jpeg'))
                
            res = client.models.generate_content(
                model='gemini-2.5-flash',
                contents=contents_payload,
                config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.0)
            )
            
            data = json.loads(res.text)
            action = data.get("action")
            
            log_to_cloud(action=data.get("action", "unknown"), details=data)
            
            if action == "complete":
                msg = data.get("message", "Task declared complete by Vision Engine.")
                add_log(f"Mission Complete: {msg}")
                set_final_report(msg)
                break
            elif action == "yield":
                reason = data.get("reason", "Unknown reason.")
                add_log(f"Agent Yielding to Human: {reason}")
                trigger_yield()
            elif action == "click":
                target = data.get("target_text")
                add_log(f"Cycle {loop_count}: Clicking '{target}'")
                add_log(browser_env.click_element(target))
            elif action == "type":
                target = data.get("target_text")
                val = data.get("input_value")
                add_log(f"Cycle {loop_count}: Typing '{val}' into '{target}'")
                add_log(browser_env.type_text(target, val))
            elif action == "scroll":
                add_log(f"Cycle {loop_count}: Scrolling down")
                add_log(browser_env.scroll_page())
            elif action == "back":
                add_log(f"Cycle {loop_count}: Going back")
                add_log(browser_env.go_back())
                
            if action != "yield":
                time.sleep(2) # Let UI settle
            
    except Exception as e:
        add_log(f"Fatal error in loop: {str(e)}")
        print(traceback.format_exc())
    finally:
        pass
