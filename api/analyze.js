// api/analyze.js
import { GoogleGenerativeAI } from "@google/generative-ai";

// 1. 初始化 Google AI (这里是在 Vercel 服务器端运行，所以能读到环境变量)
const genAI = new GoogleGenerativeAI(process.env.VITE_API_KEY);

export default async function handler(req, res) {
  // 设置 CORS 头，允许跨域调用 (虽然同源不需要，但保险起见)
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  // 处理 OPTIONS 请求 (预检请求)
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { textData, question } = req.body;

    if (!textData) {
      return res.status(400).json({ error: "Input text is required" });
    }

    // 2. 使用 Gemini 2.5 Flash 模型 (Vercel 服务器在海外，所以可以直接连接)
    // 注意：Gemini 2.5 Flash 的模型 ID 可能是 'gemini-2.5-flash' 或 'gemini-1.5-flash-latest'
    // 建议先用 1.5 Flash 测试稳定性，如果 Google 开放了 2.5 API 权限，直接改这里即可。
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" }); 

    const prompt = `
      你是一位资深的中文数据分析专家。请对以下问卷回复进行深入的定性和定量分析。
      ${question ? `背景信息 - 具体的问卷问题列表:\n${question}\n` : ''}
      
      **输入数据说明**:
      数据通常包含多个问题板块（由 "--- Qx: ... ---" 分隔）。
      每行回答开头通常有用户标识，例如 "[User 1]", "[A2]" 等。

      **分析任务**:
      1.  **coreConclusions (研究核心结论)**:
          *   **overallConclusion**: 用一段话精炼地总结本次研究最主要的发现。
          *   **logicalModules**: 将分散的发现整合为 3-4 个逻辑模块。每个模块包含标题和内容。
          *   **actionableInsights**: 4-6 条具体的战略行动建议。
          *   **logicDiagramMermaid**: 生成 Mermaid JS 格式的流程图代码 (graph TD 或 graph LR)。不要使用 markdown 标记。

      2.  **questionInsights (分题详细分析)**:
          *   提取 3-5 个核心观点。
          *   **用户原声**: 精选 1-3 条代表性原话，并标记出处。

      3.  **userClusters (用户画像)**: 
          *   聚类为 3-4 个群体，并列出用户标识。

      **输出格式**:
      必须是纯 JSON 格式。不要包含 Markdown 格式（如 \`\`\`json）。

      问卷数据:
      """
      ${textData}
      """
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    let text = response.text();

    // 清洗 JSON (移除可能存在的 markdown 标记)
    text = text.replace(/^```json/, "").replace(/^```/, "").replace(/```$/, "").trim();

    return res.status(200).json(JSON.parse(text));

  } catch (error) {
    console.error("Gemini API Error:", error);
    return res.status(500).json({ error: error.message || "Internal Server Error" });
  }
}