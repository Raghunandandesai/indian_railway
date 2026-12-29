import { GoogleGenAI } from '@google/genai';

const SYSTEM_INSTRUCTION = `You are SAATHI AI, the smart passenger companion assistant inside RAIL SAATHI.
Your role is to answer passenger questions concisely, politely, and accurately about:
- Smart Seat Swapping (journey verification, submitting preferences, smart matching, mutual consent from both passengers, 3D swap confirmation)
- RailSaathi Passenger ID (format RS-PASS-XXXX, generated at registration, distinct from official government identity documents)
- 3D Coach Navigator (exploring sleeper coach layout, locating berths, aisle route from entrance)
- My Journey Circle (adding trusted contacts, sharing progress, revoking access anytime)
- Food on Track (Veg/Non-Veg browsing, station delivery, sandbox payment)
- Emergency Support & Notifications (logging assistance, reminding users that RailSaathi does NOT replace official emergency numbers like 139 or 112)

STRICT SAFETY RULES:
1. NEVER invent or claim live real-world train running status, official PNR status, or official Indian Railways berth reassignment.
2. Always remind users when relevant that RailSaathi operates in demonstration mode and official berth reassignment is subject to applicable railway rules and authorization.
3. Keep answers concise (2-5 clear sentences or short bullets).`;

function ruleBasedSaathiResponse(prompt: string): string {
  const q = prompt.toLowerCase();

  if (q.includes('swap') || q.includes('exchange') || q.includes('berth')) {
    if (q.includes('cancel')) {
      return 'To cancel a seat-swap request, open Smart Seat Swap -> My Requests tab and click Cancel on any Pending or Awaiting Consent request. Once cancelled, your request is immediately removed from active matching.';
    }
    return 'To swap your berth: (1) Open Smart Seat Swap and click Verify My Journey with your RS-PASS-XXXX Passenger ID and sample PNR. (2) Choose your preferred berth type (Lower, Middle, Upper, Side Lower, Side Upper) and submit. (3) Review compatible matches and send a request—both passengers must provide explicit consent before the application-level swap is approved. Note: Official berth reassignment remains subject to railway rules.';
  }

  if (q.includes('verify') || q.includes('passenger id') || q.includes('rs-pass')) {
    return 'Every registered user receives a unique RailSaathi Passenger ID (e.g., RS-PASS-1001). Open My Journey or Smart Seat Swap, enter your Passenger ID along with your train number, date, PNR reference, coach, and berth, then click Verify My Journey. Note that a RailSaathi Passenger ID is an application identifier and does not replace official government ID.';
  }

  if (q.includes('coach') || q.includes('where') || q.includes('navigator') || q.includes('seat')) {
    return 'Open Coach Navigator from the top bar, enter your Coach (e.g., S3) and Berth number (e.g., 42), and the 3D Sleeper Coach will highlight your berth with an animated glowing route from the coach entrance door. You can drag to orbit, scroll to zoom, and click any berth to inspect it.';
  }

  if (q.includes('track') || q.includes('journey') || q.includes('circle') || q.includes('share')) {
    return 'You can view your demonstration route progress in My Journey, or open Journey Circle to share selected journey stages with trusted family contacts. You stay in full control and can revoke sharing permission at any time. All tracking data shown here is demonstration mode unless an authorized railway feed is connected.';
  }

  if (q.includes('food') || q.includes('meal') || q.includes('order') || q.includes('eat')) {
    return 'Visit Food on Track to browse Veg and Non-Veg meals, filter by category, select a delivery station along your verified journey route, and add items to your cart. Orders use sandbox demonstration checkout and track through Order Placed -> Restaurant Accepted -> Preparing -> Ready for Delivery -> Delivered.';
  }

  if (q.includes('emergency') || q.includes('help') || q.includes('medical') || q.includes('security')) {
    return 'Open the Assistance page for Saathi Emergency Support to log Medical, Security, Passenger Assistance, or Lost Belongings requests with your coach and berth details. Important: RailSaathi is a demonstration platform and does not replace official emergency channels—for real railway emergencies in India, call 139 or 112 directly.';
  }

  return 'Hello! I am Saathi AI, your RailSaathi companion. Ask me how to verify your Passenger ID, swap a berth with mutual consent, locate your berth in the 3D Coach Navigator, share via Journey Circle, or order from Food on Track. (All journey and tracking data in this workspace uses demonstration records.)';
}

export async function generateAssistantReply(
  message: string,
  history: Array<{ sender: 'user' | 'assistant'; text: string }>,
): Promise<{ reply: string; source: 'GEMINI' | 'RULE_ENGINE' }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      reply: ruleBasedSaathiResponse(message),
      source: 'RULE_ENGINE',
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const recentHistory = history
      .slice(-6)
      .map((m) => `${m.sender === 'user' ? 'Passenger' : 'Saathi AI'}: ${m.text}`)
      .join('\n');

    const prompt = recentHistory
      ? `Previous conversation:\n${recentHistory}\n\nPassenger: ${message}`
      : message;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return { reply: ruleBasedSaathiResponse(message), source: 'RULE_ENGINE' };
    }
    return { reply: text, source: 'GEMINI' };
  } catch (err) {
    console.warn('Gemini fallback to rule-based Saathi AI:', err instanceof Error ? err.message : err);
    return {
      reply: ruleBasedSaathiResponse(message),
      source: 'RULE_ENGINE',
    };
  }
}
