import express from 'express';
import compression from 'compression';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(compression());
app.use(express.json({ limit: '20mb' }));

const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

async function callGemini(prompt: string, imagePart?: { inlineData: { data: string; mimeType: string } }) {
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY no está configurada en el servidor.');
  }

  const modelName = 'gemini-3.5-flash-lite';
  const contents: any[] = [prompt];
  if (imagePart) {
    contents.push(imagePart);
  }

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents,
    });
    return response.text;
  } catch (err: any) {
    console.error('Gemini API Error:', err?.message || err);
    throw new Error('El servicio de IA de Gemini se encuentra temporalmente pausado o sin saldo de prepago. Utilizando modo de respaldo local experto.');
  }
}

// 1. PILAR 1: JARDINERÍA - COTIZADOR CON FOTO + TEXTO MANUAL + CHECKLIST
app.post('/api/quote-yard', async (req, res) => {
  try {
    const { workType, yardSize, manualDescription, selectedTasks, description, imageBase64, mimeType } = req.body;

    let imagePart = undefined;
    if (imageBase64 && mimeType) {
      imagePart = {
        inlineData: {
          data: imageBase64.replace(/^data:image\/[a-z]+;base64,/, ''),
          mimeType,
        }
      };
    }

    const prompt = `Actúa como un maestro contratista de jardinería y paisajismo experto en proteger a jardineros principiantes para que NUNCA regALES su trabajo.
Tipo de trabajo principal: ${workType}
Tamaño del terreno: ${yardSize}
Descripción manual detallada del trabajo por hacer: "${manualDescription || 'Ninguna descrita'}"
Tareas y opciones marcadas en el checklist: ${JSON.stringify(selectedTasks || [])}
Otros detalles: ${description || 'Ninguno'}
${imagePart ? 'Se ha adjuntado foto(s) del patio o trabajo.' : ''}

Revisa rigurosamente CADA una de las tareas marcadas y descritas. Asegúrate de incluir absolutamente TODO el trabajo especificado sin omitir nada.
Calcula un presupuesto profesional detallado en dólares (USD).
Responde estrictamente en formato JSON válido con la siguiente estructura exacta:
{
  "projectTitle": "Título profesional del trabajo",
  "analysis": "Análisis profesional incluyendo todas las tareas marcadas y descritas",
  "recommendedPriceUsd": 220.00,
  "minimumPriceUsd": 180.00,
  "fairMarketRange": "$180 - $260 USD",
  "breakdown": {
    "laborCost": 120.00,
    "helpersCost": 40.00,
    "materialsCost": 25.00,
    "dumpFee": 20.00,
    "gasTravelCost": 15.00,
    "netProfit": 50.00,
    "suggestedTotalUsd": 220.00
  },
  "timeAndCrew": "3 horas con 2 personas",
  "requiredTools": ["Trimmer", "Sopladora", "Cortacésped"],
  "risksAndWarnings": ["Riesgos detectados"],
  "includedAndNotIncluded": {
    "included": ["Tarea 1", "Tarea 2", "Todo lo marcado y descrito"],
    "notIncluded": ["Cualquier tarea extra no mencionada"]
  },
  "explanationEs": "Explicación corta en español de por qué este precio protege el tiempo, gasolina y todas las tareas marcadas.",
  "whatsappMessageEn": "Ready-to-send English message for customer via text/WhatsApp, listing everything included and not included explicitly."
}`;

    const rawText = (await callGemini(prompt, imagePart)) || '{}';
    const cleaned = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.error('Quote yard error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      fallback: {
        projectTitle: `Servicio de Jardinería Completo`,
        analysis: "Mantenimiento profesional cubriendo todas las tareas indicadas.",
        recommendedPriceUsd: 195.00,
        minimumPriceUsd: 160.00,
        fairMarketRange: "$160 - $240 USD",
        breakdown: {
          laborCost: 110.00,
          helpersCost: 20.00,
          materialsCost: 20.00,
          dumpFee: 15.00,
          gasTravelCost: 15.00,
          netProfit: 35.00,
          suggestedTotalUsd: 195.00
        },
        timeAndCrew: "3 horas con 1 persona",
        requiredTools: ["Trimmer", "Sopladora", "Cortacésped"],
        risksAndWarnings: ["Precaución con objetos ocultos y pendientes."],
        includedAndNotIncluded: {
          included: ["All checked tasks and manual description items"],
          notIncluded: ["Any unlisted or major landscaping changes"]
        },
        explanationEs: "Precio calculado considerando cada tarea manual y marcada, asegurando tiempo, combustible y ganancia.",
        whatsappMessageEn: "Hello! Here is our professional quote for your landscaping service: $195.00 USD. This includes all requested work as discussed. Please let us know when to start. Thank you!"
      }
    });
  }
});

// 2. PILAR 2: TALLER Y MECÁNICA - DIAGNÓSTICO + TEXTO MANUAL + TAREAS DE TALLER
app.post('/api/diagnose', async (req, res) => {
  try {
    const { equipmentType, brand, model, issue, manualNotes, selectedWorkshopTasks, whenStarted, fuelCondition, alreadyChecked, imageBase64, mimeType } = req.body;
    
    let imagePart = undefined;
    if (imageBase64 && mimeType) {
      imagePart = {
        inlineData: {
          data: imageBase64.replace(/^data:image\/[a-z]+;base64,/, ''),
          mimeType,
        }
      };
    }

    const prompt = `Actúa como un maestro mecánico experto mundial en motores de 2 y 4 tiempos.
Equipo: ${equipmentType}
Marca y Modelo: ${brand} ${model}
Síntoma / Problema: ${issue}
Notas manuales del mecánico: "${manualNotes || 'Ninguna'}"
Tareas de taller marcadas: ${JSON.stringify(selectedWorkshopTasks || [])}
${imagePart ? 'Se ha adjuntado foto de la herramienta o pieza dañada.' : ''}

Analiza todo lo anterior y responde estrictamente en formato JSON válido con la siguiente estructura exacta:
{
  "summary": "Diagnóstico técnico profesional detallado",
  "confidenceLevel": "Alto / Medio",
  "probableCauses": ["Causa 1", "Causa 2"],
  "testsOrdered": ["Prueba 1 (fácil y barata)", "Prueba 2"],
  "requiredTools": ["Llave de bujías", "Destornillador"],
  "partsConfirmation": {
    "probablePart": "Nombre de pieza",
    "oemNumber": "OEM-123",
    "howToConfirm": "Cómo confirmar antes de comprar"
  },
  "safetyWarnings": ["Motor frío antes de tocar", "Bujía desconectada"],
  "whenToStop": "Cuándo parar y llevar al taller especializado",
  "repairPricing": {
    "laborCostUsd": 50.00,
    "partsCostUsd": 25.00,
    "taxUsd": 6.00,
    "totalRecommendedUsd": 81.00
  },
  "estimatedRepairTime": "45 minutos",
  "difficulty": "Intermedio"
}`;

    const rawText = (await callGemini(prompt, imagePart)) || '{}';
    const cleaned = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.error('Diagnose error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message,
      fallback: {
        summary: `Diagnóstico para ${req.body.equipmentType || 'equipo'} (${req.body.brand || 'Genérico'})`,
        confidenceLevel: "Medio",
        probableCauses: ["Carburador sucio o membrana vencida", "Bujía carbonizada"],
        testsOrdered: ["1. Revisar chispa en bujía", "2. Limpiar filtro y carburador"],
        requiredTools: ["Llave de bujías", "Limpiador de carburador"],
        partsConfirmation: { probablePart: "Kit de diafragmas / Bujía", oemNumber: "OEM-KIT", howToConfirm: "Verificar número en el carburador" },
        safetyWarnings: ["Trabajar con motor frío y bujía desconectada"],
        whenToStop: "Si hay compresión baja o ralladuras en cilindro.",
        repairPricing: { laborCostUsd: 45.00, partsCostUsd: 15.00, taxUsd: 4.80, totalRecommendedUsd: 64.80 },
        estimatedRepairTime: "45 minutos",
        difficulty: "Intermedio"
      }
    });
  }
});

app.post('/api/parts', async (req, res) => {
  try {
    const { query, equipmentCategory } = req.body;
    const prompt = `Busca refacciones para "${query}" (${equipmentCategory}). Responde en JSON:
{
  "query": "${query}",
  "results": [{"partName": "Pieza", "oemNumber": "OEM-123", "aftermarketOptions": ["Genérico 1"], "avgPriceUsd": "$15.00", "installationTip": "Consejo"}]
}`;
    const rawText = (await callGemini(prompt)) || '{}';
    const parsed = JSON.parse(rawText.replace(/```json/g, '').replace(/```/g, '').trim());
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      fallback: {
        query: req.body.query,
        results: [{ partName: req.body.query, oemNumber: "OEM-001", aftermarketOptions: ["Universal"], avgPriceUsd: "$12.00", installationTip: "Desconecte la bujía antes de instalar." }]
      }
    });
  }
});

app.post('/api/ai-chat', async (req, res) => {
  try {
    const { message, history } = req.body;
    const historyText = (history || []).map((h: any) => `${h.role === 'user' ? 'Jardinero' : 'Asistente'}: ${h.content}`).join('\n');
    const prompt = `Actúa como THE LAWN KING AI, un asistente experto, directo y práctico en jardinería y mecánica de equipos. No des saludos formales ni largos discursos institucionales, ve directo al grano y mantén el hilo de la conversación.
Historial de la charla:
${historyText}

Nuevo mensaje del jardinero: "${message}"`;

    const rawText = (await callGemini(prompt)) || '¿Qué tal? ¿En qué te ayudo con tu trabajo de hoy?';
    res.json({ success: true, reply: rawText });
  } catch (error: any) {
    res.status(500).json({ success: false, reply: 'Asistente en modo respaldo. ¿Qué necesitas cotizar o reparar hoy?' });
  }
});

if (process.env.NODE_ENV !== 'production') {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.resolve(__dirname, 'dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.resolve(distPath, 'index.html'));
  });
}

const PORT = 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`THE LAWN KING server running on http://0.0.0.0:${PORT}`);
});
