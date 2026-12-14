import { Router } from "express";
import PDFDocument from "pdfkit";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { pool } from "../db/pool.js";
import { AiSummaryUnavailableError, getAiSummary } from "../services/aiSummary.js";

const router = Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function safeFilename(title) {
  const filename = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

  return filename || "painting-details";
}

async function findPainting(id) {
  const { rows } = await pool.query(
    `SELECT p.id, p.title, a.name AS artist_name, a.era AS artist_era,
            a.bio AS artist_bio, p.year, p.category, p.style, p.medium,
            p.surface, p.description, p.ai_summary, p.image_url
     FROM paintings p
     LEFT JOIN artists a ON a.id = p.artist_id
     WHERE p.id = $1`,
    [id],
  );
  return rows[0] || null;
}

router.get("/:id/export/pdf", async (request, response, next) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    const painting = await findPainting(request.params.id);
    if (!painting) {
      return response.status(404).json({ error: "Painting not found." });
    }
    try {
      painting.ai_summary = await getAiSummary(painting);
    } catch (error) {
      if (error instanceof AiSummaryUnavailableError) {
        return response.status(503).json({ error: error.message });
      }
      throw error;
    }

    const filename = `${safeFilename(painting.title)}.pdf`;
    response.setHeader("Content-Type", "application/pdf");
    response.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    const document = new PDFDocument({ size: "A4", margin: 54 });
    document.on("error", next);
    document.pipe(response);
    document.font("Helvetica-Bold").fontSize(24).text(painting.title);
    document.moveDown();

    const details = [
      ["Artist", painting.artist_name || "Unknown"],
      ["Year", painting.year || "Unknown"],
      ["Category", painting.category || "Unknown"],
      ["Style", painting.style || "Unknown"],
      ["Medium", painting.medium || "Unknown"],
      ["Surface", painting.surface || "Unknown"],
    ];

    for (const [label, value] of details) {
      document.font("Helvetica-Bold").fontSize(11).text(`${label}: `, { continued: true });
      document.font("Helvetica").text(String(value));
    }

    document.moveDown();
    document.font("Helvetica-Bold").fontSize(14).text("Description");
    document.moveDown(0.5);
    document.font("Helvetica").fontSize(11).text(painting.description || "No description available.");

    if (painting.ai_summary) {
      document.moveDown();
      document.font("Helvetica-Bold").fontSize(14).text("AI-generated summary");
      document.moveDown(0.5);
      document.font("Helvetica").fontSize(11).text(painting.ai_summary);
    }

    document.moveDown();
    document.font("Helvetica").fontSize(9).fillColor("#716d78").text(`Image: ${painting.image_url}`);
    document.end();
    return undefined;
  } catch (error) {
    return next(error);
  }
});

router.get("/:id/export/word", async (request, response, next) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: "Painting ID is invalid." });
  }

  try {
    const painting = await findPainting(request.params.id);
    if (!painting) {
      return response.status(404).json({ error: "Painting not found." });
    }
    try {
      painting.ai_summary = await getAiSummary(painting);
    } catch (error) {
      if (error instanceof AiSummaryUnavailableError) {
        return response.status(503).json({ error: error.message });
      }
      throw error;
    }

    const details = [
      ["Artist", painting.artist_name || "Unknown"],
      ["Year", painting.year || "Unknown"],
      ["Category", painting.category || "Unknown"],
      ["Style", painting.style || "Unknown"],
      ["Medium", painting.medium || "Unknown"],
      ["Surface", painting.surface || "Unknown"],
    ];
    const children = [
      new Paragraph({ text: painting.title, heading: HeadingLevel.TITLE }),
      ...details.map(([label, value]) => new Paragraph({
        children: [
          new TextRun({ text: `${label}: `, bold: true }),
          new TextRun(String(value)),
        ],
      })),
      new Paragraph({ text: "Description", heading: HeadingLevel.HEADING_1 }),
      new Paragraph({ text: painting.description || "No description available." }),
    ];

    if (painting.ai_summary) {
      children.push(
        new Paragraph({ text: "AI-generated summary", heading: HeadingLevel.HEADING_1 }),
        new Paragraph({ text: painting.ai_summary }),
      );
    }
    children.push(new Paragraph({ text: `Image: ${painting.image_url}` }));

    const document = new Document({ sections: [{ children }] });
    const buffer = await Packer.toBuffer(document);
    const filename = `${safeFilename(painting.title)}.docx`;
    response.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    response.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return response.send(buffer);
  } catch (error) {
    return next(error);
  }
});

export default router;
