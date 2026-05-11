import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

export async function extractNotesAndFlashcards(content: string) {
  const prompt = `Extract core concepts and generate flashcards from the following notes for a student preparing for competitive exams.
  
  Notes: ${content}
  
  Return the result as a JSON object with:
  - concepts: array of { name, description }
  - flashcards: array of { question, answer, explanation }
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          concepts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                description: { type: Type.STRING }
              },
              required: ["name", "description"]
            }
          },
          flashcards: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                answer: { type: Type.STRING },
                explanation: { type: Type.STRING }
              },
              required: ["question", "answer", "explanation"]
            }
          }
        },
        required: ["concepts", "flashcards"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function processImageWithAI(base64: string, mimeType: string) {
  const prompt = `This is a screenshot/photo of a student's notes or textbook. 
  Extract the text content and then generate a summary and flashcards.
  
  Return the result as a JSON object with:
  - title: A short descriptive title
  - subject: The likely subject (e.g., Physics, Chemistry)
  - content: The full extracted text
  - flashcards: array of { question, answer, explanation }
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        { inlineData: { data: base64, mimeType } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          subject: { type: Type.STRING },
          content: { type: Type.STRING },
          flashcards: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                answer: { type: Type.STRING },
                explanation: { type: Type.STRING }
              },
              required: ["question", "answer", "explanation"]
            }
          }
        },
        required: ["title", "subject", "content", "flashcards"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function chatWithTutor(history: any[], message: string, context?: string) {
  const contents = [
    ...history.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    })),
    { role: 'user', parts: [{ text: message }] }
  ];

  const systemInstruction = `You are a specialized AI tutor for competitive exams (JEE, NEET, UPSC). Your goal is to simplify complex concepts, test understanding, and generate challenging questions. Be calm, encouraging, and precise. 

${context ? `Use the following student's notes as context for your answers:\n${context}` : ""}

When the user asks for a quiz, test, or summary, you MUST respond with a JSON object.
JSON schema for widgets:
{
  "text": "Your natural language response",
  "widget": {
    "type": "quiz" | "summary",
    "questions": [ { "q": "...", "options": ["...", "..."], "a": "exact_option_text", "explanation": "..." } ],
    "points": [ "...", "..." ]
  }
}
If no widget is needed, just respond with plain text or markdown.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents,
    config: {
      systemInstruction
    }
  });

  return response.text;
}
