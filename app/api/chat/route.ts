
import { GoogleGenAI } from "@google/genai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { streamText } from "ai";
import { DataAPIClient } from "@datastax/astra-db-ts";

// ------------------------------------
// Environment Variables
// ------------------------------------

const {
  ASTRA_DB_NAMESPACE,
  ASTRA_DB_COLLECTION,
  ASTRA_DB_ENDPOINT,
  ASTRA_DB_APPLICATION_TOKEN,
  GEMINI_API_KEY,
} = process.env;

// ------------------------------------
// Gemini Configuration
// ------------------------------------

if (!GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is missing");
}

const googleProvider = createGoogleGenerativeAI({
  apiKey: GEMINI_API_KEY,
});

const gemini = new GoogleGenAI({
  apiKey: GEMINI_API_KEY,
});

// ------------------------------------
// Astra DB Configuration
// ------------------------------------

if (
  !ASTRA_DB_APPLICATION_TOKEN ||
  !ASTRA_DB_ENDPOINT ||
  !ASTRA_DB_NAMESPACE ||
  !ASTRA_DB_COLLECTION
) {
  throw new Error("Astra DB environment variables are missing");
}

const client = new DataAPIClient(
  ASTRA_DB_APPLICATION_TOKEN
);

const db = client.db(ASTRA_DB_ENDPOINT, {
  keyspace: ASTRA_DB_NAMESPACE,
});

// ------------------------------------
// Extract Message Text
// ------------------------------------

function getText(message: any): string {
  if (typeof message?.content === "string") {
    return message.content;
  }

  if (Array.isArray(message?.parts)) {
    return message.parts
      .filter((part: any) => part.type === "text")
      .map((part: any) => part.text)
      .join("");
  }

  return "";
}

// ------------------------------------
// Error Handler
// ------------------------------------

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

// ------------------------------------
// POST API Route
// ------------------------------------

export async function POST(req: Request) {
  try {
    const { messages } = await req.json();

    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response("No messages provided", {
        status: 400,
      });
    }

    const latestMessage = getText(
      messages[messages.length - 1]
    );

    if (!latestMessage.trim()) {
      return new Response("Message cannot be empty", {
        status: 400,
      });
    }

    // ------------------------------------
    // Step 1: Generate Embedding
    // ------------------------------------

    let vector: number[];

    try {
      console.log("Generating Gemini embedding...");

      const embedding = await gemini.models.embedContent({
        model: "gemini-embedding-001",
        contents: latestMessage,
        config: {
          outputDimensionality: 1536,
        },
      });

      const embeddingVector = embedding.embeddings?.[0]?.values;

      if (!embeddingVector) {
        throw new Error(
          "Gemini returned no embedding vector"
        );
      }

      vector = embeddingVector;

      console.log("Embedding generated successfully");
    } catch (error) {
      console.error("Embedding generation failed:", error);

      return new Response(
        "Failed to generate question embedding. Please try again.",
        { status: 503 }
      );
    }

    // ------------------------------------
    // Step 2: Search Astra DB
    // ------------------------------------

    let docContext = "";

    try {
      console.log("Searching Astra DB...");

      const collection = db.collection(
        ASTRA_DB_COLLECTION
      );

      const documents = await collection
        .find(
          {},
          {
            sort: {
              $vector: vector,
            },
            limit: 10,
          }
        )
        .toArray();

      docContext = documents
        .map((doc: any) => doc.text)
        .filter(Boolean)
        .join("\n\n");

      console.log(
        `Retrieved ${documents.length} documents`
      );
    } catch (error) {
      console.error("Astra DB search failed:", error);

      return new Response(
        "Failed to retrieve relevant documents from the database.",
        { status: 500 }
      );
    }

    // ------------------------------------
    // Step 3: Build System Prompt
    // ------------------------------------

    const system = `
You are an AI assistant who knows everything about Formula One.

Use the following context to augment your knowledge about Formula One racing.

The context contains recent information from Wikipedia,
the official F1 website, and other sources.

If the context does not contain the information you need,
answer using your existing knowledge.

Do not mention the source of your information.

Format responses using Markdown where applicable.
Do not return images.

----------------
START CONTEXT

${docContext}

END CONTEXT
`;

    // ------------------------------------
    // Step 4: Generate AI Response
    // ------------------------------------

    console.log("Generating Gemini response...");

    const result = streamText({
      model: googleProvider("gemini-3.8-flash"),

      system,

      messages: messages.map((message: any) => ({
        role: message.role,
        content: getText(message),
      })),

      maxRetries: 2,

      onError({ error }) {
        console.error(
          "Gemini response generation failed:",
          error
        );
      },
    });

    // ------------------------------------
    // Step 5: Return Streaming Response
    // ------------------------------------

    return result.toUIMessageStreamResponse({
      onError: (error) => {
        console.error("Streaming error:", error);

        return error instanceof Error
          ? error.message
          : "Gemini service is temporarily unavailable.";
      },
    });

  } catch (error) {
    console.error("API Route Error:", error);

    const message = getErrorMessage(error);

    if (
      /quota exceeded|exceeded your current quota|rate limit|resource_exhausted/i.test(
        message
      )
    ) {
      return new Response(
        "Gemini API quota exceeded. Please check your API usage and billing.",
        { status: 429 }
      );
    }

    if (
      /high demand|overloaded|temporarily unavailable|503|unavailable/i.test(
        message
      )
    ) {
      return new Response(
        "Gemini is currently experiencing high demand. Please try again later.",
        { status: 503 }
      );
    }

    return new Response(
      "Internal Server Error",
      { status: 500 }
    );
  }
}
