import { GoogleGenerativeAI, GoogleAIFileManager } from '@google/generative-ai';
import * as fs from 'fs';

const API_KEY = process.env.GEMINI_API_KEY || '';

export class GeminiService {
  private genAI: GoogleGenerativeAI;
  private fileManager: GoogleAIFileManager;

  constructor() {
    if (!API_KEY) {
      throw new Error('GEMINI_API_KEY is not set in environment variables');
    }
    this.genAI = new GoogleGenerativeAI(API_KEY);
    this.fileManager = new GoogleAIFileManager(API_KEY);
  }

  /**
   * Upload a file to Gemini File API
   */
  async uploadFile(filePath: string, mimeType: string, displayName?: string) {
    try {
      const uploadResult = await this.fileManager.uploadFile(filePath, {
        mimeType,
        displayName: displayName || filePath.split('/').pop(),
      });

      console.log(`Uploaded file: ${uploadResult.file.displayName}`);
      console.log(`URI: ${uploadResult.file.uri}`);

      return {
        uri: uploadResult.file.uri,
        name: uploadResult.file.name,
        displayName: uploadResult.file.displayName,
        mimeType: uploadResult.file.mimeType,
      };
    } catch (error) {
      console.error('Error uploading file to Gemini:', error);
      throw error;
    }
  }

  /**
   * Get file details from Gemini
   */
  async getFile(fileName: string) {
    try {
      const file = await this.fileManager.getFile(fileName);
      return file;
    } catch (error) {
      console.error('Error getting file from Gemini:', error);
      throw error;
    }
  }

  /**
   * Delete a file from Gemini
   */
  async deleteFile(fileName: string) {
    try {
      await this.fileManager.deleteFile(fileName);
      console.log(`Deleted file: ${fileName}`);
    } catch (error) {
      console.error('Error deleting file from Gemini:', error);
      throw error;
    }
  }

  /**
   * Chat with documents using RAG
   * @param query User's question
   * @param fileUris Array of Gemini file URIs to ground the response
   */
  async chatWithDocuments(query: string, fileUris: string[]) {
    try {
      const model = this.genAI.getGenerativeModel({
        model: 'gemini-1.5-flash',
      });

      // Prepare the parts with file references and the query
      const parts: any[] = [];

      // Add file references for grounding
      for (const uri of fileUris) {
        parts.push({
          fileData: {
            mimeType: 'application/pdf', // You may need to track this per file
            fileUri: uri,
          },
        });
      }

      // Add the user's query
      parts.push({
        text: `Based on the provided documents, please answer the following question. If the answer is not found in the documents, please say so.\n\nQuestion: ${query}`,
      });

      const result = await model.generateContent(parts);
      const response = result.response;
      const text = response.text();

      return text;
    } catch (error) {
      console.error('Error in chat with documents:', error);
      throw error;
    }
  }

  /**
   * Simple chat without documents
   */
  async chat(query: string, history?: Array<{ role: string; content: string }>) {
    try {
      const model = this.genAI.getGenerativeModel({
        model: 'gemini-1.5-flash',
      });

      let prompt = query;
      if (history && history.length > 0) {
        const historyText = history
          .map((msg) => `${msg.role}: ${msg.content}`)
          .join('\n');
        prompt = `${historyText}\nuser: ${query}`;
      }

      const result = await model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      return text;
    } catch (error) {
      console.error('Error in chat:', error);
      throw error;
    }
  }
}

export const geminiService = new GeminiService();
