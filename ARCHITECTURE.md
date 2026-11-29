# System Architecture — ArpiBot AI (E-Commerce Store Assistant)

## 1. Project Overview
- **Track:** Track B (AI Application & System Design)
- **Project Name:** ArpiBot AI — Intelligent E-Commerce Store & RAG Assistant
- **Objective:** Help online shoppers discover products through natural language search, track live orders, and get instant answers on store shipping and return policies without hallucinated prices or stock counts.
- **Tech Stack:** Node.js / FastAPI (Backend), OpenAI / Gemini API (LLM & Embeddings), ChromaDB / Pinecone (Vector Database), MongoDB / PostgreSQL (Orders DB), Vanilla JS / React (Storefront UI).

---

## 2. Input → Processing → Output (IPO) Flow

### A. Input Layer
1. **Customer Query:** Natural language message entered in the storefront chat widget (e.g., *"Suggest luxury gifts under ₹1500"* or *"Where is my order #ARP-1042?"*).
2. **Session & Context Metadata:** Optional user auth token (for order verification) and the last 4 messages of conversation history.

### B. Processing Layer
1. **Input Guardrail & Sanitizer:** Validates message length, blocks prompt-injection patterns, and strips sensitive personal data.
2. **Intent Router (Classifier):** Classifies the user message into one of three execution paths:
   - **Product Discovery Intent:** Converts the query into a vector embedding and performs hybrid search (semantic similarity + price/category metadata filters) on the Product Vector Store.
   - **Order Tracking Intent:** Extracts the Order ID, queries the read-only Orders Database, and fetches real-time delivery status.
   - **Store Policy Intent:** Searches the Store Policy Knowledge Base for shipping, COD, warranty, and return rules.
3. **Context Assembler & LLM Generation:** Combines retrieved database records/chunks with strict system instructions so the LLM generates an accurate, grounded response.

### C. Output Layer
1. **Output Validator & Formatter:** Formats the response into a structured JSON object (`replyText`, `moodState`, `matchedProducts[]`, `suggestedChips[]`).
2. **Frontend UI Rendering:** Displays the assistant's reply, updates the chat mascot mood, and renders clickable product cards with live INR pricing.

---

## 3. System Architecture Diagram

### Visual Diagram (PNG)
![System Architecture Diagram](docs/architecture-diagram.png)

### Interactive Flowchart (Mermaid)
```mermaid
flowchart TD
    U[Customer on Storefront UI] -->|1. Chat Query + Session Token| API[API Gateway / Express or FastAPI]
    API --> G[Input Guardrail & Sanitizer]
    G --> R{Intent Router}

    R -->|Product Search| EMB[Embedding Model]
    EMB --> VDB[(Product Vector Store)]
    VDB -->|Top-K Products + Metadata| CTX[Context Builder]

    R -->|Order Tracking| ODB[(Orders & Users DB)]
    ODB -->|Live Order Status| CTX

    R -->|Store Policies| FAQ[(Policy Knowledge Base)]
    FAQ -->|Relevant Policy Chunks| CTX

    CTX --> LLM[LLM Response Generator]
    LLM --> OUT[Output Validator & JSON Formatter]
    OUT -->|2. Reply + Mood + Product Cards| U
```

---

## 4. Error Handling & Edge Cases
- **No Matching Products:** Returns polite fallback message with top-selling category suggestions instead of inventing products.
- **Invalid Order ID:** Prompts the user to double-check their 6-character order reference without exposing internal database errors.
- **API Timeout / Rate Limit:** Displays a graceful retry message and falls back to quick-action FAQ chips.
