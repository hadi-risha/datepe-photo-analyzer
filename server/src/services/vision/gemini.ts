import { GoogleGenAI, HarmBlockThreshold, HarmCategory } from '@google/genai';
import { observationJsonSchema } from './schema.js';
import { SYSTEM_PROMPT, USER_PROMPT } from './prompt.js';
import { ProviderBlockedError, ProviderUnavailableError, type VisionProvider } from './types.js';

export function createGeminiProvider(apiKey: string, model: string): VisionProvider {
  const ai = new GoogleGenAI({ apiKey });

  return {
    name: 'gemini',
    model,
    async observe(image, signal) {
      let response;
      try {
        response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [{ text: USER_PROMPT }, { inlineData: { mimeType: image.mimeType, data: image.data.toString('base64') } }],
            },
          ],
          config: {
            systemInstruction: SYSTEM_PROMPT,
            temperature: 0,
            responseMimeType: 'application/json',
            responseJsonSchema: observationJsonSchema,
            abortSignal: signal,
            // We are moderating, so the model must be allowed to look at risky images and flag them.
            safetySettings: [
              HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
              HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
              HarmCategory.HARM_CATEGORY_HARASSMENT,
              HarmCategory.HARM_CATEGORY_HATE_SPEECH,
            ].map((category) => ({ category, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH })),
          },
        });
      } catch (err) {
        throw new ProviderUnavailableError(err instanceof Error ? err.message : 'Vision request failed');
      }

      if (response.promptFeedback?.blockReason) {
        throw new ProviderBlockedError(String(response.promptFeedback.blockReason));
      }
      const text = response.text;
      if (!text) {
        const reason = response.candidates?.[0]?.finishReason;
        if (reason && String(reason).includes('SAFETY')) throw new ProviderBlockedError(String(reason));
        throw new ProviderUnavailableError('Empty response from vision model');
      }
      try {
        return JSON.parse(text);
      } catch {
        throw new ProviderUnavailableError('Vision model returned invalid JSON');
      }
    },
  };
}
