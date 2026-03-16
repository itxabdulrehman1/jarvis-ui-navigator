import base64
from playwright.sync_api import sync_playwright

class BrowserEnv:
    def __init__(self):
        self.playwright = None
        self.browser = None
        self.context = None
        self.page = None

    def start(self):
        if not self.playwright:
            self.playwright = sync_playwright().start()
            self.browser = self.playwright.chromium.launch(headless=False, args=['--start-maximized'])
        self.close_context()
        self.context = self.browser.new_context(viewport=None)
        self.page = self.context.new_page()

    def go_to_url(self, url: str):
        if not self.page:
            self.start()
        try:
            self.page.goto(url, wait_until="networkidle")
            self.page.bring_to_front()
            # Close obvious popups if any basic known ones exist, or just wait.
            return f"Successfully navigated to {url}"
        except Exception as e:
            return f"Navigation failed: {str(e)}"

    def take_viewport_screenshot(self) -> str:
        if not self.page:
            return ""
        try:
            screenshot_bytes = self.page.screenshot(type='jpeg', quality=80)
            return base64.b64encode(screenshot_bytes).decode('utf-8')
        except Exception as e:
            print(f"Screenshot error: {e}")
            return ""

    def scrape_interactables(self) -> str:
        if not self.page:
            return "{}"
        try:
            script = """
            () => {
                const elements = document.querySelectorAll('a, button, input, [role="button"]');
                let result = { interactables: [] };
                elements.forEach(el => {
                    let text = el.innerText || el.value || el.placeholder || el.getAttribute('aria-label') || '';
                    text = text.trim();
                    if(text && el.offsetParent !== null) { // visible elements only
                        const rect = el.getBoundingClientRect();
                        const isHeader = rect.top < 150;
                        result.interactables.push({
                            text: text.substring(0, 50),
                            type: el.tagName.toLowerCase(),
                            position: isHeader ? 'header' : 'body'
                        });
                    }
                });
                return JSON.stringify(result);
            }
            """
            return self.page.evaluate(script)
        except Exception as e:
            return f'{{"error": "{str(e)}"}}'

    def click_element(self, text: str):
        try:
            self.page.get_by_text(text, exact=True).first.click(timeout=5000, force=True)
            return f"Clicked exact text '{text}'"
        except Exception:
            try:
                self.page.get_by_text(text).first.click(timeout=5000, force=True)
                return f"Clicked partial text '{text}'"
            except Exception as e:
                return f"Failed to click '{text}': {str(e)}"

    def type_text(self, target_text: str, text: str):
        try:
            # Find input by placeholder, name, or aria-label
            selector = f"input[placeholder*='{target_text}' i], input[name*='{target_text}' i], [aria-label*='{target_text}' i]"
            loc = self.page.locator(selector).first
            if loc.count() > 0:
                loc.fill(text, timeout=5000)
                self.page.keyboard.press("Enter")
                return f"Typed '{text}' into '{target_text}'"
            else:
                # fallback text click and type
                self.page.get_by_text(target_text).first.click(force=True)
                self.page.keyboard.type(text)
                self.page.keyboard.press("Enter")
                return f"Typed '{text}' near '{target_text}'"
        except Exception as e:
            return f"Failed to type: {str(e)}"

    def scroll_page(self):
        try:
            self.page.mouse.wheel(0, 500)
            return "Scrolled down."
        except Exception as e:
            return f"Failed to scroll: {str(e)}"
            
    def go_back(self):
        try:
            self.page.go_back()
            return "Went back."
        except Exception as e:
            return f"Failed to go back: {str(e)}"

    def close_context(self):
        if self.context:
            try:
                self.context.close()
            except:
                pass
            self.context = None
            self.page = None

    def close(self):
        self.close_context()
        if self.playwright:
            if self.browser:
                try:
                    self.browser.close()
                except:
                    pass
            self.playwright.stop()
            self.playwright = None

browser_env = BrowserEnv()
