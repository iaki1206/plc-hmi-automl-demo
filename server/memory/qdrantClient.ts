import { QdrantClient } from "@qdrant/js-client-rest";
import { ENV } from "../_core/env";
import { randomUUID } from "crypto";

// Initialize Qdrant Client connected to local docker container
export const qdrant = new QdrantClient({
  url: process.env.QDRANT_URL || "http://localhost:6333",
});

const COLLECTION_NAME = "hermes_memory";
const DATASET_COLLECTION = "ics_datasets";
const VECTOR_SIZE = 4096; // Adjust based on embedding model (e.g. nomic-embed-text is 768, llama3 is 4096 depending on variant)

export async function initQdrant() {
  try {
    const collections = await qdrant.getCollections();
    const exists = collections.collections.some(
      c => c.name === COLLECTION_NAME
    );

    if (!exists) {
      console.log(`[Qdrant] Creating collection: ${COLLECTION_NAME}`);
      await qdrant.createCollection(COLLECTION_NAME, {
        vectors: {
          size: VECTOR_SIZE,
          distance: "Cosine",
        },
      });
      console.log(
        `[Qdrant] Collection ${COLLECTION_NAME} created successfully.`
      );
    } else {
      console.log(`[Qdrant] Collection ${COLLECTION_NAME} already exists.`);
    }

    const dsExists = collections.collections.some(
      c => c.name === DATASET_COLLECTION
    );
    if (!dsExists) {
      console.log(`[Qdrant] Creating collection: ${DATASET_COLLECTION}`);
      await qdrant.createCollection(DATASET_COLLECTION, {
        vectors: {
          size: VECTOR_SIZE,
          distance: "Cosine",
        },
      });
      console.log(`[Qdrant] Collection ${DATASET_COLLECTION} created successfully.`);
    } else {
      console.log(`[Qdrant] Collection ${DATASET_COLLECTION} already exists.`);
    }

  } catch (error) {
    console.error(`[Qdrant] Failed to initialize:`, error);
  }
}

export async function embedText(text: string): Promise<number[]> {
  try {
    const response = await fetch(`${ENV.ollamaBaseUrl}/api/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: ENV.hermesModel, // Using the same model for embeddings, or ideally a specialized embedding model
        prompt: text,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama embedding failed: ${response.statusText}`);
    }

    const data = await response.json();

    // Ensure the vector matches VECTOR_SIZE (pad or truncate if necessary)
    const vector = data.embedding;
    if (vector.length < VECTOR_SIZE) {
      const padded = new Array(VECTOR_SIZE).fill(0);
      for (let i = 0; i < vector.length; i++) padded[i] = vector[i];
      return padded;
    }
    return vector.slice(0, VECTOR_SIZE);
  } catch (error) {
    console.error(`[Qdrant] Embedding generation failed:`, error);
    // Return a zero vector fallback
    return new Array(VECTOR_SIZE).fill(0);
  }
}

export async function saveMemoryFact(
  text: string,
  payload: Record<string, any>
) {
  try {
    const vector = await embedText(text);
    const id = randomUUID();
    await qdrant.upsert(COLLECTION_NAME, {
      wait: true,
      points: [
        {
          id,
          vector,
          payload: {
            ...payload,
            text,
            timestamp: new Date().toISOString(),
          },
        },
      ],
    });
    return id;
  } catch (error) {
    console.error(`[Qdrant] Failed to save memory:`, error);
    return null;
  }
}

export async function searchMemory(query: string, limit: number = 3) {
  try {
    const vector = await embedText(query);
    const results = await qdrant.search(COLLECTION_NAME, {
      vector,
      limit,
      with_payload: true,
      score_threshold: 0.75,
    });
    return results;
  } catch (error) {
    console.error(`[Qdrant] Failed to search memory:`, error);
    return [];
  }
}

export async function indexDatasetMetadata(
  datasetId: string,
  text: string,
  payload: Record<string, any>
) {
  try {
    const vector = await embedText(text);
    const id = randomUUID();
    await qdrant.upsert(DATASET_COLLECTION, {
      wait: true,
      points: [
        {
          id,
          vector,
          payload: {
            ...payload,
            datasetId,
            text,
            timestamp: new Date().toISOString(),
          },
        },
      ],
    });
    return id;
  } catch (error) {
    console.error(`[Qdrant] Failed to save dataset metadata:`, error);
    return null;
  }
}

export async function searchDatasets(query: string, limit: number = 3) {
  try {
    const vector = await embedText(query);
    const results = await qdrant.search(DATASET_COLLECTION, {
      vector,
      limit,
      with_payload: true,
      score_threshold: 0.6,
    });
    return results;
  } catch (error) {
    console.error(`[Qdrant] Failed to search datasets:`, error);
    return [];
  }
}
