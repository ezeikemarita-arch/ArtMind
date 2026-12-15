import { Router } from "express";
import PDFDocument from "pdfkit";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { pool } from "../db/pool.js";

const router = Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function safeFilename(title) {
  const ascii = String(title || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return ascii || "painting-details";
}

function contentDisposition(filename, ext) {
  const fallback = `${safeFilename(filename)}.${ext}`;
  const utf8 = encodeURIComponent(`${String(filename || "painting-details").trim() || "painting-details"}.${ext}`)
    .replace(/['()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/\*/g, "%2A");
  return `attachment; filename="${fallback}"; filename*=UTF-8''${utf8}`;
}

function pdfText(value) {
  // PDFKit's built-in Helvetica only supports WinAnsi; replace unsupported chars so export never crashes.
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\t\n\x20-\x7E\xA0-\xFF]/g, "?");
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

function cachedSummary(painting) {
  const summary = typeof painting?.ai_summary === "string" ? painting.ai_summary.trim() : "";
  return summary || null;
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
    const summary = cachedSummary(painting);

    response.setHeader("Content-Type", "application/pdf");
    response.setHeader("Content-Disposition", contentDisposition(painting.title, "pdf"));

    const document = new PDFDocument({ size: "A4", margin: 54 });
    document.on("error", next);
    document.pipe(response);
    document.font("Helvetica-Bold").fontSize(24).text(pdfText(painting.title));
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
      document.font("Helvetica-Bold").fontSize(11).text(`${pdfText(label)}: `, { continued: true });
      document.font("Helvetica").text(pdfText(value));
    }

    document.moveDown();
    document.font("Helvetica-Bold").fontSize(14).text("Description");
    document.moveDown(0.5);
    document.font("Helvetica").fontSize(11).text(pdfText(painting.description || "No description available."));

    if (summary) {
      document.moveDown();
      document.font("Helvetica-Bold").fontSize(14).text("AI-generated summary");
      document.moveDown(0.5);
      document.font("Helvetica").fontSize(11).text(pdfText(summary));
    }

    document.moveDown();
    document.font("Helvetica").fontSize(9).fillColor("#716d78").text(pdfText(`Image: ${painting.image_url || "Unavailable"}`));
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
    const summary = cachedSummary(painting);

    const details = [
      ["Artist", painting.artist_name || "Unknown"],
      ["Year", painting.year || "Unknown"],
      ["Category", painting.category || "Unknown"],
      ["Style", painting.style || "Unknown"],
      ["Medium", painting.medium || "Unknown"],
      ["Surface", painting.surface || "Unknown"],
    ];
    const children = [
      new Paragraph({ text: painting.title || "Untitled", heading: HeadingLevel.TITLE }),
      ...details.map(([label, value]) => new Paragraph({
        children: [
          new TextRun({ text: `${label}: `, bold: true }),
          new TextRun(String(value)),
        ],
      })),
      new Paragraph({ text: "Description", heading: HeadingLevel.HEADING_1 }),
      new Paragraph({ text: painting.description || "No description available." }),
    ];

    if (summary) {
      children.push(
        new Paragraph({ text: "AI-generated summary", heading: HeadingLevel.HEADING_1 }),
        new Paragraph({ text: summary }),
      );
    }
    children.push(new Paragraph({ text: `Image: ${painting.image_url || "Unavailable"}` }));

    const document = new Document({ sections: [{ children }] });
    const buffer = await Packer.toBuffer(document);
    response.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    response.setHeader("Content-Disposition", contentDisposition(painting.title, "docx"));
    return response.send(buffer);
  } catch (error) {
    return next(error);
  }
});

export default router;
