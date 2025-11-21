import { AnalysisResult } from "../types";

// 注意：这里不再引入 GoogleGenAI 库了，因为前端不需要直接调它

export const analyzeSurveyData = async (textData: string, question?: string): Promise<AnalysisResult> => {
  if (!textData.trim()) {
    throw new Error("输入内容不能为空。");
  }

  try {
    // 向自己的 Vercel 后端发送请求
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ textData, question }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || `Server error: ${response.status}`);
    }

    const result = await response.json();
    
    // 二次清洗 Mermaid (虽然后端洗过一次，但前端为了保险再洗一次)
    if (result.coreConclusions?.logicDiagramMermaid) {
        let diagram = result.coreConclusions.logicDiagramMermaid;
        diagram = diagram.replace(/```mermaid\s*/g, "").replace(/```\s*/g, "");
        if (!diagram.startsWith("graph") && !diagram.startsWith("flowchart") && diagram.includes("-->")) {
            diagram = "graph TD\n" + diagram;
        }
        result.coreConclusions.logicDiagramMermaid = diagram.trim();
    }

    return result as AnalysisResult;

  } catch (error: any) {
    console.error("Analysis Failed:", error);
    throw new Error(error.message || "分析请求失败，请稍后重试。");
  }
};