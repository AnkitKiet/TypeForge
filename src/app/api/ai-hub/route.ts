import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { mode } = body;

    const apiKey = process.env.AI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'AI_API_KEY is not configured in environment variables.' }, { status: 500 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.5-flash',
      generationConfig: { responseMimeType: "application/json" }
    });

    if (mode === 'refine') {
      const { text, tone } = body;
      const prompt = `You are an elite editor. Refine the user's text to match a ${tone} tone. Fix all spelling, grammar, and sentence phrasing mistakes. You must respond strictly with a raw JSON object containing two fields: 'refinedText' (the enhanced string) and 'improvements' (a brief explanation string of your corrections).\n\nUser text: "${text}"`;
      
      const result = await model.generateContent(prompt);
      return NextResponse.json(JSON.parse(result.response.text()));
    }

    if (mode === 'coach') {
      const { sessionData } = body;
      const prompt = `You are TypeForge Coach, a biomechanical typing instructor. Analyze the user's performance metrics (WPM, accuracy, backspaceCount, missedCharacters, failedWords, and isBlindMode). Along with the raw letter metrics, you are receiving a breakdown of which exact fingers are mechanically failing the user. IF isBlindMode is true and accuracy is high (>92%): Praise their tactile muscle memory. IF isBlindMode is true and accuracy is low (<90%): Explain they are overly dependent on visual feedback and advise slowing down by 15%. Use the finger weakness breakdown to give 1 highly practical physical adjustment tip in your feedback response. Respond strictly with a raw JSON object containing two fields: 'analysis' (the custom feedback string) and 'practiceSentence' (exactly ONE custom practice text sentence focusing on their weakest letters).\n\nSession Data:\n${JSON.stringify(sessionData, null, 2)}`;
      
      const result = await model.generateContent(prompt);
      return NextResponse.json(JSON.parse(result.response.text()));
    }

    return NextResponse.json({ error: 'Invalid mode.' }, { status: 400 });

  } catch (error: any) {
    console.error('AI Hub Error:', error);
    return NextResponse.json(
      { error: error.message || 'Something went wrong communicating with Gemini.' }, 
      { status: 500 }
    );
  }
}