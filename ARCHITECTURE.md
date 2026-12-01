# System Architecture — ArpiBot AI (v2.0.0 Final Update)

## 1. Project Overview
- **Track:** Track B (AI Application & System Design)
- **Version:** `v2.0.0` (Milestone 29 Completed)
- **Project Name:** ArpiBot AI — Intelligent E-Commerce Store & RAG Assistant
- **Objective:** Help online shoppers discover products through natural language search, track live orders, get instant answers on store shipping and return policies without hallucinated prices or stock counts, and answer general shopping/styling questions safely.
- **Implemented Tech Stack:**
  - **Backend:** Node.js + Express 5 (`backend/src/server.js`, port `5055`)
  - **LLM & Fallback Chain:** Google Gemini (`gemini-3.8-flash` via `@google/genai`) → Groq OpenAI-compatible API → Instant local RAG engine (`rag-instant-engine`)
  - **Vector Store & RAG:** Local JSON vector index (`backend/data/vector-store.json`) with cosine similarity + live MongoDB catalog sync (`LiveProduct`) and INR price/stock filtering
  - **Database:** MongoDB Atlas via Mongoose (shared Track A cluster for `Orders`, `Products`, `ChatHistory`, and `ChatFeedback`)
  - **Frontend:** Vanilla HTML, CSS, and JavaScript (`frontend/`) featuring the ARPIARES storefront, floating ArpiBot mascot widget (`js/arpibot.js`), and generative AI **ARPIARES Care** (`care.html` + `js/chat.js`)

---

## 2. Input → Processing → Output (IPO) Flow

### A. Input Layer
1. **Customer Query:** Natural language message entered in the floating ArpiBot widget or the ARPIARES Care page (e.g., *"Suggest luxury gifts under ₹1500"* or *"Where is my order?"*).
2. **Session & Context Metadata:** Optional JWT auth token (`optionalAuth` for live order verification), `sessionId`, and up to the last 4 turns of conversation `history`.

### B. Processing Layer
1. **Rate Limiter & Cache (`backend/src/utils/costControl.js`):** Enforces per-user/IP rate limits and serves cached responses for non-dynamic static/FAQ queries.
2. **Input Guardrail & Sanitizer (`backend/src/utils/guardrail.js`):** Validates message length (`>= 2` chars), blocks prompt-injection and XSS patterns before any LLM call, and sanitizes input.
3. **Hybrid Context Retrieval:**
   - **Static Vector Store (`backend/src/rag/retriever.js`):** Cosine similarity search over `vector-store.json` (products + `store-policies.txt`).
   - **Live MongoDB Catalog (`fetchLiveCatalogContext`):** Queries `LiveProduct` with parsed INR price ranges (`under`, `above`, `between`) and stock availability.
   - **Live Order Tracking (`fetchLiveOrderContext`):** Queries `LiveOrder` for authenticated users or 24-character Order IDs.
4. **Prompt & LLM Generation (`backend/src/prompts/arpibot-system.txt`):** Combines recent conversation history and retrieved store context with strict JSON schema instructions, routing across:
   - `greeting` / `goodbye`
   - `product_search`
   - `store_policy`
   - `order_tracking`
   - `general_answer`

### C. Output Layer
1. **JSON Extractor & Validator (`extractJSON`):** Parses structured JSON output containing `intent`, `reply`, `matched_items[]`, and `suggested_chips[]`.
2. **Persistence & Telemetry:** Saves the conversation turn to `ChatHistory` (`backend/src/models/ChatHistory.js`) and logs usage/cache stats (`/api/usage`).
3. **Frontend UI Rendering:** Displays the assistant's reply, updates the ArpiBot mascot mood expression, and renders clickable product cards and quick-reply chips.

---

## 3. System Architecture Diagram

### Visual Diagram (PNG)
![System Architecture Diagram](docs/architecture-diagram.png)

### Interactive Flowchart (Mermaid)
```mermaid
flowchart TD
    U[Customer on Storefront / Care UI] -->|1. Query + JWT + History| API[Express 5 Server :5055]
    API --> RL[Rate Limiter & Response Cache]
    RL -->|Cache Hit| U
    RL -->|Cache Miss| G[Input Guardrail & Sanitizer]
    G --> RET{Hybrid Retriever}

    RET -->|Cosine Similarity| VDB[(vector-store.json)]
    RET -->|Price / Stock Query| PDB[(MongoDB LiveProduct)]
    RET -->|Order ID / Auth| ODB[(MongoDB LiveOrder)]

    VDB --> CTX[Context Assembler]
    PDB --> CTX
    ODB --> CTX

    CTX --> LLM[Gemini 3.8 Flash / Groq / Instant RAG Fallback]
    LLM --> OUT[JSON Extractor & Persistence]
    OUT -->|2. Reply + Intent + Chips + Products| U
```

---

## 4. Error Handling & Edge Cases
- **Upstream LLM Timeout / Failure:** Automatically falls back from Gemini (`2500ms` timeout) to Groq (`8000ms` timeout) and finally to `buildInstantRagFallback` (`rag-instant-engine`) so the user always receives a grounded reply.
- **No Matching Products:** Returns a polite fallback message or general guidance without inventing prices or products.
- **MongoDB Offline:** Gracefully falls back to local JSON persistence and `vector-store.json` without crashing.
- **Malicious / Invalid Input:** Blocked at the guardrail layer with HTTP `400` (`blocked: true`) before consuming LLM tokens.
