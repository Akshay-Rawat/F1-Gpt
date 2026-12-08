# 🏎️ F1-GPT

An AI chatbot for Formula 1 fans. Ask it about drivers, teams, races, records and F1 history, and it answers using up-to-date F1 content instead of relying only on what the model already knows.

F1-GPT uses **Retrieval-Augmented Generation (RAG)**: F1 articles and pages are scraped, split into chunks, turned into vector embeddings and stored in Astra DB. When you ask a question, the most relevant chunks are retrieved and passed to Google Gemini Flash, which writes the answer.

---

## ✨ Features

- 💬 **Chat interface** for asking anything about Formula 1
- 🔍 **Vector search** over F1 content stored in Astra DB
- ⚡ **Fast, low-cost answers** with Gemini Flash
- 🧠 **RAG pipeline** that grounds answers in real data, which reduces made-up facts
- 🔄 **Seed script** to load and refresh the knowledge base

---

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend & API | Next.js (App Router), TypeScript |
| LLM | Google Gemini Flash |
| Embeddings | Google Gemini embedding model |
| Vector database | DataStax Astra DB |
| Data loading | Custom scraping/seed script (`scripts/`) |

---

## ⚙️ How It Works

```mermaid
flowchart LR
    subgraph Ingest["📥 1. Ingest (npm run seed)"]
        A[F1 pages & articles] --> B[Scrape]
        B --> C[Split into chunks]
        C --> D[Create embeddings<br/>Gemini embedding model]
    end

    D --> E[(Astra DB<br/>vector store)]

    subgraph Retrieve["🔍 2. Retrieve"]
        F[User question] --> G[Embed question]
        G --> H[Similarity search]
    end

    E --> H

    subgraph Generate["🧠 3. Generate"]
        I[Question + top matching chunks] --> J[Gemini Flash]
        J --> K[Answer]
    end

    H --> I
```

1. **Ingest** – The seed script scrapes F1 sources, splits the text into chunks, and stores each chunk's embedding in Astra DB.
2. **Retrieve** – A user's question is embedded and compared against the stored vectors to find the closest matching chunks.
3. **Generate** – The question and the retrieved context are sent to Gemini Flash, which writes an answer based on that context.

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18 or later
- An [Astra DB](https://astra.datastax.com/) account with a vector-enabled database
- A [Google AI Studio](https://aistudio.google.com/) API key for Gemini

### 1. Clone the repo

```bash
git clone https://github.com/Akshay-Rawat/F1-Gpt.git
cd F1-Gpt
npm install
```

### 2. Set up environment variables

Create a `.env` file in the project root:

```env
ASTRA_DB_NAMESPACE=default_keyspace
ASTRA_DB_COLLECTION=f1gpt
ASTRA_DB_API_ENDPOINT=https://your-database-id-region.apps.astra.datastax.com
ASTRA_DB_APPLICATION_TOKEN=AstraCS:your-token
GEMINI_API_KEY=your-gemini-api-key
```

> ⚠️ **Never commit your `.env` file.** Make sure it's listed in `.gitignore`.

### 3. Seed the database

Load F1 content into Astra DB:

```bash
npm run seed
```

### 4. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and start asking questions.

---

## 💡 Example Questions

- Who has the most World Championships in F1 history?
- What changed in the 2026 regulations?
- Tell me about the history of the Monaco Grand Prix.
- Which team does Lewis Hamilton drive for?

---

## 📁 Project Structure

```
f1-gpt/
├── app/             # Next.js pages, chat UI and API route
├── scripts/         # Scraping, chunking and database seeding
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## 🗺️ Roadmap

- [ ] Show the sources used for each answer
- [ ] Scheduled refresh of the knowledge base
- [ ] Use a structured F1 stats API for exact numbers and results
- [ ] Deploy to Vercel

---

## 🙌 Acknowledgements

Built with [Next.js](https://nextjs.org/), [Astra DB](https://www.datastax.com/products/datastax-astra) and [Google Gemini](https://ai.google.dev/).

---

## 📄 License

This project is open source under the [MIT License](LICENSE).
