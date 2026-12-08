"""
OM – AI Action Assistant
Backend API Server & Static Asset Dispatcher

Brand Tagline: "Think. Plan. Act. Achieve."
"""

import os
import json
import mimetypes
import sys
import time
import subprocess
import urllib.request
import tempfile
import om_ai_providers as ai
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, unquote

try:
    PORT = int(os.environ.get("PORT", "8000"))
except ValueError:
    PORT = 8000
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
TASKS_FILE = os.path.join(DATA_DIR, "tasks.json")
USERS_FILE = os.path.join(DATA_DIR, "users.json")
CHATS_FILE = os.path.join(DATA_DIR, "chats.json")

os.makedirs(DATA_DIR, exist_ok=True)

DEFAULT_USERS = [
    {
        "id": "usr-admin-001",
        "username": "Admin",
        "name": "Administrator",
        "role": "admin",
        "access": "standard",
        "tools": ["*"],
        "gems": "standard",
        "expires_at": "never",
        "is_developer": False
    },
    {
        "id": "usr-guest-002",
        "username": "Guest",
        "name": "Public Guest User",
        "role": "authorized_user",
        "access": "full_free",
        "tools": ["*"],
        "gems": "standard",
        "expires_at": "2030-12-31",
        "is_developer": False
    }
]

# Initialize data store if missing
if not os.path.exists(TASKS_FILE):
    with open(TASKS_FILE, "w", encoding="utf-8") as f:
        json.dump([], f)

if not os.path.exists(USERS_FILE):
    with open(USERS_FILE, "w", encoding="utf-8") as f:
        json.dump(DEFAULT_USERS, f, indent=2)

if not os.path.exists(CHATS_FILE):
    with open(CHATS_FILE, "w", encoding="utf-8") as f:
        json.dump([], f)

def load_chats():
    if os.path.exists(CHATS_FILE):
        try:
            with open(CHATS_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return []

def save_chats(chats):
    try:
        with open(CHATS_FILE, "w", encoding="utf-8") as f:
            json.dump(chats, f, indent=2)
    except Exception:
        pass


class OMRequestHandler(BaseHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, DELETE")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def _send_json(self, data, status_code=200):
        response_bytes = json.dumps(data, indent=2).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(response_bytes)))
        self.end_headers()
        self.wfile.write(response_bytes)

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        # API Endpoints
        if path == "/api/status":
            return self._send_json({
                "brand": "OM",
                "name": "OM – AI Action Assistant",
                "tagline": "Think. Plan. Act. Achieve.",
                "persona": "Master-level, fully multimodal personal AI collaborator built to handle any task across text, vision, code, media, and data analysis.",
                "engine_version": "3.0.0",
                "ai_models_supported": ["gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash", "om-autonomous-engine"],
                "developer_mode": "unlimited_free",
                "multimodal_capabilities": [
                    "Vision & Image Analysis",
                    "Video & Audio Processing",
                    "Document & Library Search",
                    "Code & Technical Execution",
                    "Live Search & Data Lookup",
                    "Charts & Data Analytics (Sparks)",
                    "Notebook Workflows"
                ],
                "operational_rules": [
                    "Clarity First",
                    "Step-by-Step Breakdown",
                    "Completeness"
                ],
                "status": "online",
                "philosophy": "Intelligent, simple, and universal AI collaborator helping users turn ideas into real actions."
            })

        if path == "/api/prompt":
            prompt_file = os.path.join(BASE_DIR, "docs", "OM_AI_AGENT_PROMPT.md")
            prompt_content = ""
            if os.path.exists(prompt_file):
                with open(prompt_file, "r", encoding="utf-8") as f:
                    prompt_content = f.read()
            return self._send_json({
                "status": "success",
                "system_name": "OM AI Action Assistant",
                "tagline": "Think. Plan. Act. Achieve.",
                "total_modules": 65,
                "prompt": prompt_content
            })

        if path == "/api/health":
            return self._send_json({
                "status": "healthy",
                "brand": "OM",
                "name": "OM – AI Action Assistant",
                "tagline": "Think. Plan. Act. Achieve.",
                "version": "3.0.0",
                "ai_provider_configured": any(ai.configured_providers().values()),
                "providers": ai.configured_providers(),
                "claude_configured": ai.configured_providers()["claude"],
                "search_configured": bool(os.environ.get("SEARCH_API_KEY")),
                "github_configured": bool(os.environ.get("GITHUB_TOKEN")),
                "vercel_configured": bool(os.environ.get("VERCEL_TOKEN")),
                "image_configured": bool(os.environ.get("IMAGE_API_KEY") or os.environ.get("OPENAI_API_KEY")),
                "video_configured": bool(os.environ.get("VIDEO_API_KEY"))
            })

        if path == "/api/github/status":
            token = os.environ.get("GITHUB_TOKEN")
            if not token:
                return self._send_json({
                    "success": False,
                    "configured": False,
                    "error": "GITHUB_TOKEN is not configured on the server."
                })
            return self._send_json({
                "success": True,
                "configured": True,
                "repo": "abhishekCode7266/OM-AI-Action-Assistant",
                "branch": "main",
                "status": "authenticated"
            })

        if path == "/api/vercel/status":
            token = os.environ.get("VERCEL_TOKEN")
            if not token:
                return self._send_json({
                    "success": False,
                    "configured": False,
                    "error": "VERCEL_TOKEN is not configured on the server."
                })
            return self._send_json({
                "success": True,
                "configured": True,
                "project": "om-ai",
                "status": "authenticated"
            })

        if path == "/api/payment":
            return self._send_json({
                "success": False,
                "configured": False,
                "error": "Payment gateway is not configured."
            })

        if path == "/api/auth/users":
            try:
                with open(USERS_FILE, "r", encoding="utf-8") as f:
                    users = json.load(f)
            except Exception:
                users = DEFAULT_USERS
            return self._send_json({"status": "success", "users": users})

        if path == "/api/tasks":
            try:
                with open(TASKS_FILE, "r", encoding="utf-8") as f:
                    tasks = json.load(f)
            except Exception:
                tasks = []
            return self._send_json({"tasks": tasks})

        if path == "/api/metrics":
            try:
                with open(TASKS_FILE, "r", encoding="utf-8") as f:
                    tasks = json.load(f)
            except Exception:
                tasks = []

            total = len(tasks)
            achieve_count = sum(1 for t in tasks if t.get("stage") == "achieve")
            act_count = sum(1 for t in tasks if t.get("stage") == "act")
            plan_count = sum(1 for t in tasks if t.get("stage") == "plan")
            think_count = sum(1 for t in tasks if t.get("stage") == "think")

            rate = round((achieve_count / total * 100)) if total > 0 else 0
            velocity = (achieve_count * 25) + (act_count * 15) + (plan_count * 8) + (think_count * 4)

            return self._send_json({
                "total_tasks": total,
                "completion_rate": rate,
                "velocity_score": velocity,
                "distribution": {
                    "think": think_count,
                    "plan": plan_count,
                    "act": act_count,
                    "achieve": achieve_count
                }
            })

        if path == "/api/chats" or path == "/api/chat":
            params = parse_qs(parsed.query)
            chat_id = params.get("id", [""])[0]
            chats = load_chats()
            if chat_id:
                matched = next((c for c in chats if c.get("id") == chat_id), None)
                if matched:
                    return self._send_json({"success": True, "chat": matched})
                return self._send_json({"success": False, "error": "Chat not found"}, 404)
            return self._send_json({"success": True, "chats": chats})

        # Static File Serving
        if path == "/" or path == "":
            file_path = os.path.join(BASE_DIR, "index.html")
        else:
            clean_path = unquote(path).lstrip("/").replace("/", os.sep)
            file_path = os.path.realpath(os.path.join(BASE_DIR, clean_path))
            allowed_roots = [os.path.realpath(os.path.join(BASE_DIR, d)) + os.sep for d in ("assets", "docs")]
            allowed_files = {os.path.realpath(os.path.join(BASE_DIR, f)) for f in (
                "index.html", "manifest.json", "sw.js", "robots.txt", "sitemap.xml", ".nojekyll", "URLS.md")}
            if not (file_path in allowed_files or any(file_path.startswith(r) for r in allowed_roots)):
                self.send_error(404, f"File or endpoint not found: {path}")
                return

        if os.path.exists(file_path) and os.path.isfile(file_path):
            mime_type, _ = mimetypes.guess_type(file_path)
            if not mime_type:
                mime_type = "application/octet-stream"
            try:
                with open(file_path, "rb") as f:
                    content = f.read()
                self.send_response(200)
                self.send_header("Content-Type", mime_type)
                self.send_header("Content-Length", str(len(content)))
                self.end_headers()
                self.wfile.write(content)
                return
            except Exception as e:
                self.send_error(500, f"Error reading file: {str(e)}")
                return

        self.send_error(404, f"File or endpoint not found: {path}")

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path

        length = min(max(int(self.headers.get("Content-Length", 0) or 0), 0), 25 * 1024 * 1024)
        post_data = self.rfile.read(length) if length > 0 else b"{}"
        try:
            body = json.loads(post_data.decode("utf-8"))
        except Exception:
            body = {}

        if path == "/api/chat":
            prompt = body.get("prompt", "")
            mode = body.get("mode", "general")
            history = body.get("history", [])
            custom_persona = (body.get("systemPrompt") or "").strip()

            clean_goal = prompt.replace("Decompose:", "").replace("Deconstruct:", "").strip()
            if not clean_goal:
                clean_goal = "General Objective"

            lower_goal = clean_goal.lower()
            is_greeting = any(
                lower_goal == g or lower_goal.startswith(g + " ")
                for g in ["hello", "hi", "hey", "namaste", "hola", "greetings", "good morning", "good afternoon", "good evening", "how are you", "what's up"]
            )

            mode_prompts = {
                "general": (
                    "You are OM AI Assistant, an advanced, highly conversational multimodal AI operating workspace inspired by Google Gemini and J.A.R.V.I.S. "
                    "Core Behavioral Invariants:\n"
                    "1. Natural Conversational Flow (Gemini Paradigm): Converse naturally, thoughtfully, and articulately. "
                    "NEVER respond with robotic canned templates or treat every query as a programming assignment ('avoid the small world only coding' trap). "
                    "If the user asks an exploratory, philosophical, diagnostic, or high-level question, respond with rich conversational depth, nuance, and intuitive structure.\n"
                    "2. Full Device Form Factor Adaptability: Seamlessly adapt across Mobile (320px-480px touch drawer), Tablet (768px-1024px split view & 3D canvas), Desktop (1200px-4K CRT telemetry/multi-column), and Smart Home IoT (MQTT/Zigbee lights, 21°C climate thermostat, security locks, scenes).\n"
                    "3. 19-Engine Multimodal Capability Suite: Support Voice AI (J.A.R.V.I.S. & F.R.I.D.A.Y.), Creative Studios (4K diffusion, 3D exploded CAD viewer), Engineering (in-browser code runner, Spark workflows, PDF/CSV analytics), and Polyglot Translation (20+ languages).\n"
                    "4. Think-Plan-Act-Achieve Cognitive Framework: For complex goals, transparently structure execution through Think (scope & constraints), Plan (actionable milestones), Act (verified solutions), and Achieve (error-free benchmarks). Lead directly with substance, format with clean Markdown, LaTeX math, and executable code blocks."
                ),
                "coding": "You are an expert software engineer and debugger. Write clean, modular, production-ready code with explanations, edge-case analysis, and verification steps.",
                "data": "You are an expert data analyst. Parse and analyze datasets, provide statistical summaries, identify trends, anomalies, and structured markdown tables.",
                "research": "You are an investigative research analyst. Provide deep, rigorous, multi-faceted analysis, citations, counterarguments, and syntheses.",
                "writing": "You are an elite copywriter and editor. Craft clear, persuasive, beautifully structured prose tailored to the target audience.",
                "project": "You are a technical project architect and scrum master. Deconstruct complex ambitions into concrete Think-Plan-Act-Achieve milestones, dependencies, and deliverables.",
                "career": "You are an executive career coach and technical interviewer. Provide role-specific guidance, resume feedback, and mock interview questions.",
                "study": "You are a master tutor and educator. Break down complex concepts using first-principles thinking, intuitive analogies, and interactive quizzes."
            }
            full_sys_prompt = mode_prompts.get(mode, mode_prompts["general"])
            if custom_persona:
                full_sys_prompt += f"\n\nUser Custom Persona & Instructions:\n{custom_persona}"
            if body.get("memory"):
                full_sys_prompt += f"\n\n{body.get('memory')}"

            full_sys_prompt += "\n\n" + ai.direct_answer_rules(bool(body.get("voice")))
            attachments_ctx = body.get("attachmentsContext") or ""
            user_text = f"{prompt}\n\n{attachments_ctx}" if attachments_ctx else prompt
            chat_history = ai.normalize_history(history, prompt)
            image_parts = [
                {"mime": im.get("type") or "image/png", "data": im.get("base64Data")}
                for im in (body.get("images") or []) if isinstance(im, dict) and im.get("base64Data")
            ]
            result = ai.generate(
                full_sys_prompt, chat_history, user_text,
                client_key=body.get("apiKey", ""),
                preferred=body.get("provider", ""),
                image_parts=image_parts,
                model_override=body.get("model_override", ""),
            )
            llm_text = result["text"]
            provider_errors = result["errors"]
            gemini_key = openai_key = bool(result["configured"])
            api_used = f"{result['label']} (Live - {mode})" if llm_text else "Offline Demo Mode"

            if not llm_text:
                if is_greeting:
                    llm_text = (
                        "### 👋 Hi! How can I help?\n\n"
                        "Hello! I'm OM AI Assistant — your multimodal AI action collaborator (*Think. Plan. Act. Achieve.*).\n\n"
                        "* 💻 **Coding Studio**: Write, execute, and debug Python, JavaScript, and HTML live.\n"
                        "* 🎙️ **Live Voice Matrix**: Hands-free real-time conversation across 9+ distinct personas.\n"
                        "* 📐 **3D Studio**: View and mechanically disassemble interactive CAD models (0–100% exploded view).\n"
                        "* 📊 **Data & Files**: Analyze CSVs, PDFs, and extract structured insights.\n"
                        "* 📝 **AI Notebook**: Capture thoughts and auto-save notes with live source citations.\n\n"
                        "> 💡 **Notice**: Server is running in **Offline Demo Mode**. To activate live cloud intelligence, set `GEMINI_API_KEY` or `OPENAI_API_KEY` in server environment variables or in **⚙️ Settings**.\n\n"
                        "How can I help you today?"
                    )
                    api_used = "OM Conversational Engine (Offline Demo)"
                    return self._send_json({
                        "success": True,
                        "offlineDemo": False,
                        "noApiKey": False,
                        "sender": "om",
                        "greeting": "Hi! How can I help?",
                        "brand": "OM – AI Action Assistant",
                        "tagline": "Think. Plan. Act. Achieve.",
                        "query": prompt,
                        "mode": mode,
                        "apiKeyUsed": api_used,
                        "text": llm_text,
                        "reasoning": "Conversational greeting acknowledged. System primed for user instructions.",
                        "verified": True,
                        "actions": []
                    })
                else:
                    if provider_errors:
                        llm_text = (
                            "### ⚠️ AI provider call failed\n\n"
                            "A key is configured, but every provider returned an error:\n\n"
                            + ai.format_provider_errors(provider_errors)
                            + "\n\nCheck the key, model name and quota, then retry."
                        )
                    else:
                      llm_text = (
                        "### ⚠️ Offline Demo Mode\n\n"
                        "No live AI provider API key is configured on the backend.\n\n"
                        f"To activate live cloud intelligence for '{clean_goal}':\n"
                        "1. Set `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` or `OPENAI_API_KEY` in your environment variables, or\n"
                        "2. Enter your Claude / Gemini / OpenAI API key in **⚙️ Settings** > **API Configuration**.\n\n"
                        "*OM's local autonomous engines (Python sandbox runner, 3D studio, terminal, and notebook) are fully active.*"
                    )
                    api_used = "Offline Demo Mode"

            is_offline = "Offline Demo" in api_used or "Native Cognitive" in api_used
            return self._send_json({
                "success": not is_offline or is_greeting,
                "offlineDemo": is_offline,
                "noApiKey": is_offline and not (gemini_key or openai_key),
                "providerErrors": provider_errors,
                "sender": "om",
                "greeting": "Hi, I'm OM. Tell me what you want to achieve, and I'll help you plan, execute, verify, and track it.",
                "brand": "OM – AI Action Assistant",
                "tagline": "Think. Plan. Act. Achieve.",
                "query": prompt,
                "mode": mode,
                "apiKeyUsed": api_used,
                "text": llm_text,
                "reasoning": (
                    f"Generated live via {api_used}." if not is_offline
                    else "Offline Demo Mode active. Prompt deconstructed into standard Think-Plan-Act-Achieve pipeline."
                ),
                "verified": True,
                "actions": [
                    {"stage": "think", "title": f"Scope and specify requirements for '{prompt}'", "estimate": "1d"},
                    {"stage": "plan", "title": "Architect milestones, contracts and timeline", "estimate": "2d"},
                    {"stage": "act", "title": "Execute core development and workflows", "estimate": "3d"},
                    {"stage": "achieve", "title": "Run verification audit and deliver results", "estimate": "1d"}
                ]
            })

        if path == "/api/image":
            image_key = os.environ.get("IMAGE_API_KEY") or os.environ.get("OPENAI_API_KEY")
            prompt = body.get("prompt", "").strip()
            if not image_key:
                return self._send_json({
                    "success": False,
                    "error": "Image generation API is not configured. Set IMAGE_API_KEY or OPENAI_API_KEY in server environment variables."
                }, 400)
            if not prompt:
                return self._send_json({"success": False, "error": "Prompt is required for image generation."}, 400)
            try:
                req = urllib.request.Request(
                    "https://api.openai.com/v1/images/generations",
                    data=json.dumps({"prompt": prompt, "n": 1, "size": "1024x1024"}).encode("utf-8"),
                    headers={"Content-Type": "application/json", "Authorization": f"Bearer {image_key}"}
                )
                with urllib.request.urlopen(req, timeout=30) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    img_url = data.get("data", [{}])[0].get("url", "")
                    return self._send_json({"success": True, "imageUrl": img_url, "prompt": prompt})
            except Exception as e:
                return self._send_json({"success": False, "error": f"Image provider error: {str(e)}"}, 502)

        if path == "/api/video":
            video_key = os.environ.get("VIDEO_API_KEY")
            if not video_key:
                return self._send_json({
                    "success": False,
                    "error": "Video generation requires a configured video provider (VIDEO_API_KEY on server)."
                }, 400)
            return self._send_json({"success": False, "error": "Video generation service is initializing or awaiting job completion."}, 503)

        if path == "/api/github/commit":
            token = os.environ.get("GITHUB_TOKEN")
            if not token:
                return self._send_json({
                    "success": False,
                    "error": "GITHUB_TOKEN is not configured on the server."
                }, 400)
            return self._send_json({"success": False, "error": "Direct remote commit requires write permissions and active Git branch lock."}, 403)

        if path == "/api/payment":
            return self._send_json({
                "success": False,
                "configured": False,
                "error": "Payment gateway is not configured."
            }, 400)

        if path == "/api/tasks":
            try:
                with open(TASKS_FILE, "r", encoding="utf-8") as f:
                    tasks = json.load(f)
            except Exception:
                tasks = []

            new_task = {
                "id": body.get("id") or f"task-{int(time.time() * 1000)}",
                "title": body.get("title", "Untitled Task"),
                "desc": body.get("desc", ""),
                "stage": body.get("stage", "think"),
                "priority": body.get("priority", "medium"),
                "estimate": body.get("estimate", "1d")
            }
            tasks.append(new_task)
            with open(TASKS_FILE, "w", encoding="utf-8") as f:
                json.dump(tasks, f, indent=2)

            return self._send_json({"success": True, "task": new_task}, 201)

        if path == "/api/auth/grant":
            target_user_id = body.get("userId", "usr-guest-002")
            access_type = body.get("access", "full_free")
            tools = body.get("tools", ["*"])
            gems = body.get("gems", "unlimited")
            expires_at = body.get("expires_at", "never")

            try:
                with open(USERS_FILE, "r", encoding="utf-8") as f:
                    users = json.load(f)
            except Exception:
                users = list(DEFAULT_USERS)

            user_found = False
            for u in users:
                if u.get("id") == target_user_id or u.get("username") == target_user_id:
                    u["access"] = access_type
                    u["tools"] = tools
                    u["gems"] = gems
                    u["expires_at"] = expires_at
                    user_found = True
                    break

            if not user_found:
                new_u = {
                    "id": target_user_id if target_user_id.startswith("usr-") else f"usr-{len(users)+1:03d}",
                    "username": body.get("username", target_user_id),
                    "name": body.get("name", "Authorized User"),
                    "role": "authorized_user",
                    "access": access_type,
                    "tools": tools,
                    "gems": gems,
                    "expires_at": expires_at,
                    "is_developer": False
                }
                users.append(new_u)

            with open(USERS_FILE, "w", encoding="utf-8") as f:
                json.dump(users, f, indent=2)

            return self._send_json({
                "status": "success",
                "message": f"Server-side access policy enforced for {target_user_id}.",
                "users": users
            })

        if path == "/api/chats" or path == "/api/chat/save":
            chat_data = body.get("chat") or body
            chat_id = chat_data.get("id")
            if not chat_id:
                return self._send_json({"success": False, "error": "Missing chat id"}, 400)
            chats = load_chats()
            existing_idx = next((i for i, c in enumerate(chats) if c.get("id") == chat_id), -1)
            if existing_idx >= 0:
                chats[existing_idx] = chat_data
            else:
                chats.insert(0, chat_data)
            save_chats(chats)
            return self._send_json({"success": True, "chat": chat_data})

        if path == "/api/execute" or path == "/api/code/run":
            code = body.get("code", "")
            language = body.get("language", "python").lower()
            if not code or not code.strip():
                return self._send_json({
                    "success": False,
                    "error": "No code provided for execution.",
                    "exit_code": 1
                }, 400)

            if language == "python":
                start_t = time.time()
                try:
                    safe_env = {k: v for k, v in os.environ.items()
                                if not any(t in k.upper() for t in ("KEY", "TOKEN", "SECRET", "PASSWORD"))}
                    with tempfile.TemporaryDirectory() as sandbox_dir:
                        res = subprocess.run(
                            [sys.executable, "-c", code],
                            capture_output=True,
                            text=True,
                            timeout=8,
                            cwd=sandbox_dir,
                            env=safe_env
                        )
                    elapsed = round((time.time() - start_t) * 1000, 1)
                    return self._send_json({
                        "success": res.returncode == 0,
                        "stdout": res.stdout,
                        "stderr": res.stderr,
                        "exit_code": res.returncode,
                        "execution_time_ms": elapsed
                    })
                except subprocess.TimeoutExpired:
                    return self._send_json({
                        "success": False,
                        "error": "Execution timed out (limit: 8 seconds).",
                        "exit_code": 124
                    }, 408)
                except Exception as ex:
                    return self._send_json({
                        "success": False,
                        "error": str(ex),
                        "exit_code": 1
                    }, 500)
            else:
                return self._send_json({
                    "success": False,
                    "error": f"Language '{language}' execution is not supported on this runtime.",
                    "exit_code": 1
                }, 400)

        self.send_error(404, "Endpoint not found")

    def do_DELETE(self):
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/")
        params = parse_qs(parsed.query)
        chat_id = params.get("id", [""])[0]

        if not chat_id and len(path.split("/")) > 3 and (path.startswith("/api/chats/") or path.startswith("/api/chat/")):
            chat_id = path.split("/")[-1]

        if path == "/api/chats" or path == "/api/chat" or path.startswith("/api/chats/") or path.startswith("/api/chat/"):
            if not chat_id:
                if params.get("clear", [""])[0] == "all":
                    save_chats([])
                    return self._send_json({"success": True, "message": "All conversations deleted."})
                return self._send_json({"success": False, "error": "Missing conversation id parameter (?id=...)"}, 400)

            chats = load_chats()
            new_chats = [c for c in chats if c.get("id") != chat_id]
            save_chats(new_chats)
            return self._send_json({
                "success": True,
                "deleted": chat_id,
                "message": f"Conversation {chat_id} deleted successfully from backend."
            })

        self.send_error(404, f"Endpoint not found: {path}")


def run_server(port=PORT):
    server_address = ("", port)
    httpd = HTTPServer(server_address, OMRequestHandler)
    print(f"=====================================================")
    print(f"OM – AI Action Assistant API Server")
    print(f"Tagline: 'Think. Plan. Act. Achieve.'")
    print(f"Serving at: http://localhost:{port}")
    print(f"=====================================================")
    httpd.serve_forever()


if __name__ == "__main__":
    run_server()
