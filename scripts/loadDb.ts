import { DataAPIClient } from "@datastax/astra-db-ts";
import { PuppeteerWebBaseLoader } from "@langchain/community/document_loaders/web/puppeteer";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { GoogleGenAI } from "@google/genai";
import "dotenv/config";

type SimilarityMetric = "dot_product" | "cosine" | "euclidean"

const { ASTRA_DB_NAMESPACE,
    ASTRA_DB_COLLECTION,
    ASTRA_DB_ENDPOINT,
    ASTRA_DB_APPLICATION_TOKEN,
    GEMINI_API_KEY
} = process.env;

const gemini = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

const f1Data = [
    "https://en.wikipedia.org/wiki/Formula_One",
    "https://www.formula1.com/en/latest/all",
]

const client = new DataAPIClient(ASTRA_DB_APPLICATION_TOKEN!)
const db = client.db(ASTRA_DB_ENDPOINT!, { keyspace: ASTRA_DB_NAMESPACE })

const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 512,
    chunkOverlap: 100
})

const createCollection = async (similarityMetric: SimilarityMetric = "cosine") => {
    try {
        await db.dropCollection(ASTRA_DB_COLLECTION!) // removes the old empty collection
    } catch (e) {
        
    }
    const res = await db.createCollection(ASTRA_DB_COLLECTION!, {
        vector: {
            dimension: 1536,
            metric: similarityMetric
        }
    })
    console.log(res)
}

const loadSampleData = async () => {
    const collection = db.collection(ASTRA_DB_COLLECTION!)
    for (const url of f1Data) {
        const content = await scrapePage(url)
        if (!content) {
            console.log("No content for", url)
            continue
        }
        const chunks = await splitter.splitText(content)
        for (const chunk of chunks) {
            const embedding = await gemini.models.embedContent({
                model: "gemini-embedding-001",
                contents: chunk,
                config: { outputDimensionality: 1536 }
            })

            const vector = embedding.embeddings![0].values!

            const res = await collection.insertOne({
                $vector: vector,
                text: chunk
            })
            console.log(res)

            await new Promise(r => setTimeout(r, 700)) 
        }
    }
}

const scrapePage = async (url: string) => {
    const loader = new PuppeteerWebBaseLoader(url, {
        launchOptions: {
            headless: true
        },
        gotoOptions: {
            waitUntil: "domcontentloaded"
        },
        evaluate: async (page, browser) => {
            const result = await page.evaluate(() => document.body.innerText)
            await browser.close()
            return result
        }
    })

    return await loader.scrape()
}

createCollection().then(() => loadSampleData())