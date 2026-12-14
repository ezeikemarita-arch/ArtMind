import { pool } from "../server/src/db/pool.js";
import {
  extractPaintingColors,
  inspectPaintingImage,
  savePaintingImage,
} from "../server/src/services/paintingImages.js";

const museumApiUrl = "https://openaccess-api.clevelandart.org/api";
const maxImageBytes = 5 * 1024 * 1024;
const sampleArtists = [
  "Avery Wells",
  "Mina Laurent",
  "Jonah Reed",
  "Sofia Bell",
  "Elias North",
  "Nora Vale",
];
const sampleTitles = [
  "Blue Hour Garden",
  "Quiet Orchard",
  "The Open Field",
  "Petals in Morning Light",
  "Still Water",
  "A Figure at Rest",
  "Golden Hillside",
  "Wildflower Study",
  "Rain over the Meadow",
  "Violet Horizon",
  "River in Spring",
  "The Sunlit Vase",
  "Evening Path",
  "Abstract in Ochre",
  "Clouds above the Lake",
  "Red Poppies",
  "Forest Canopy",
  "Portrait in Blue",
  "Coastal Stillness",
  "Greenhouse Notes",
  "Silver Birch Grove",
  "Dancing Shapes",
  "A Quiet Chapel",
  "Dawn over the Valley",
  "Summer Leaves",
  "The Garden Gate",
  "Blue and Amber",
  "Mountain Light",
  "Small White Flowers",
  "A Peaceful Shore",
];

const catalogue = [
  { id: 93014, category: "Landscape", style: "Romanticism" },
  { id: 152006, category: "Landscape", style: "Realism" },
  { id: 143602, category: "Landscape", style: "Realism" },
  { id: 141639, category: "Landscape", style: "Romanticism" },
  { id: 143272, category: "Landscape", style: "Tonalism" },
  { id: 134072, category: "Landscape", style: "Tonalism" },
  { id: 130391, category: "Flower", style: "Impressionism" },
  { id: 136207, category: "Flower", style: "Baroque" },
  { id: 115067, category: "Flower", style: "Symbolism" },
  { id: 172784, category: "Flower", style: "Modernism" },
  { id: 149769, category: "Flower", style: "Pre-Raphaelite" },
  { id: 147607, category: "Nature", style: "Realism" },
  { id: 93239, category: "Nature", style: "Precisionism" },
  { id: 150140, category: "Nature", style: "Baroque" },
  { id: 128393, category: "Nature", style: "Expressionism" },
  { id: 151555, category: "Nature", style: "Realism" },
  { id: 124089, category: "Figurative", style: "Baroque" },
  { id: 160885, category: "Figurative", style: "Baroque" },
  { id: 102578, category: "Figurative", style: "Impressionism" },
  { id: 127571, category: "Figurative", style: "Renaissance" },
  { id: 109507, category: "Figurative", style: "Renaissance" },
  { id: 143278, category: "Abstract", style: "De Stijl" },
  { id: 135299, category: "Figurative", style: "Post-Impressionism" },
  { id: 125104, category: "Figurative", style: "Impressionism" },
  { id: 135382, category: "Figurative", style: "Impressionism" },
  { id: 320778, category: "Landscape", style: "Neo-Impressionism" },
  { id: 139727, category: "Religious", style: "Gothic" },
  { id: 128838, category: "Religious", style: "Gothic" },
  { id: 146416, category: "Religious", style: "Romanticism" },
  { id: 84662, category: "Religious", style: "Symbolism" },
].map((artwork, index) => ({
  ...artwork,
  legacyTitle: sampleTitles[index],
  legacyArtist: sampleArtists[index % sampleArtists.length],
}));

function getArtistName(artwork) {
  const creator = artwork.creators?.find((item) => item.role === "artist")
    || artwork.creators?.[0];
  return creator?.description?.replace(/\s+\(.+$/, "").trim() || "Unknown artist";
}

function getYear(date) {
  const year = String(date || "").match(/\b\d{3,4}\b/);
  return year ? Number(year[0]) : null;
}

function getSurface(technique) {
  if (/\bcanvas\b/i.test(technique || "")) return "Canvas";
  if (/\bwood\b|\bpanel\b|\bboard\b/i.test(technique || "")) return "Wood";
  if (/\bpaper\b/i.test(technique || "")) return "Paper";
  return null;
}

function getMedium(technique) {
  if (/\boil\b/i.test(technique || "")) return "Oil";
  if (/\bacrylic\b/i.test(technique || "")) return "Acrylic";
  if (/\bwatercolou?r\b/i.test(technique || "")) return "Watercolour";
  return null;
}

async function fetchArtwork(item) {
  const metadataResponse = await fetch(`${museumApiUrl}/artworks/${item.id}`, {
    signal: AbortSignal.timeout(30000),
  });
  if (!metadataResponse.ok) {
    throw new Error(`Cleveland Museum API returned ${metadataResponse.status} for artwork ${item.id}.`);
  }

  const { data: artwork } = await metadataResponse.json();
  const imageUrl = artwork?.images?.web?.url;
  if (
    artwork?.type !== "Painting"
    || artwork.share_license_status !== "CC0"
    || !imageUrl
  ) {
    throw new Error(`Artwork ${item.id} is not a CC0 painting with an available image.`);
  }

  const imageUrlParts = new URL(imageUrl);
  if (
    imageUrlParts.protocol !== "https:"
    || imageUrlParts.hostname !== "openaccess-cdn.clevelandart.org"
  ) {
    throw new Error(`Artwork ${item.id} image URL is outside the Cleveland Museum CDN.`);
  }

  const imageResponse = await fetch(imageUrl, {
    signal: AbortSignal.timeout(30000),
  });
  if (!imageResponse.ok) {
    throw new Error(`Could not download artwork ${item.id} image (${imageResponse.status}).`);
  }
  const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());
  if (imageBuffer.length > maxImageBytes) {
    throw new Error(`Artwork ${item.id} image exceeds the 5 MiB storage limit.`);
  }

  const image = await inspectPaintingImage({ buffer: imageBuffer });
  const sourceUrl = artwork.url || `https://clevelandart.org/art/${artwork.id}`;

  return {
    ...item,
    artwork,
    image,
    artistName: getArtistName(artwork),
    dominantColors: await extractPaintingColors(imageBuffer),
    description: `Open-access artwork from the Cleveland Museum of Art. This work and its image are marked CC0. Source: ${sourceUrl}`,
    medium: getMedium(artwork.technique),
    surface: getSurface(artwork.technique),
    year: getYear(artwork.creation_date),
  };
}

async function seed() {
  const importedArtworks = [];
  for (let index = 0; index < catalogue.length; index += 5) {
    const batch = catalogue.slice(index, index + 5);
    importedArtworks.push(...await Promise.all(batch.map(fetchArtwork)));
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const item of importedArtworks) {
      const artistResult = await client.query(
        `INSERT INTO artists (name, bio)
         VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET bio = COALESCE(artists.bio, EXCLUDED.bio)
         RETURNING id`,
        [item.artistName, item.artwork.creators?.[0]?.description || null],
      );
      const artistId = artistResult.rows[0].id;
      const values = [
        item.artwork.title,
        artistId,
        item.year,
        item.surface,
        item.medium,
        item.category,
        item.style,
        item.description,
        item.dominantColors,
        10 + ((item.id * 7) % 90),
      ];

      const legacyResult = await client.query(
        `UPDATE paintings
         SET title = $1, artist_id = $2, year = $3, surface = $4, medium = $5,
             category = $6, style = $7, description = $8, ai_summary = NULL,
             image_url = '/api/paintings/' || id::text || '/image',
             dominant_colors = $9, popularity = $10, updated_at = now()
         WHERE title = $11
           AND artist_id = (SELECT id FROM artists WHERE name = $12)
         RETURNING id`,
        [...values, item.legacyTitle, item.legacyArtist],
      );

      let paintingId = legacyResult.rows[0]?.id;
      if (!paintingId) {
        const paintingResult = await client.query(
          `WITH new_painting AS (SELECT gen_random_uuid() AS id)
           INSERT INTO paintings (
             id, title, artist_id, year, surface, medium, category, style, description,
             image_url, dominant_colors, popularity
           )
           SELECT id, $1, $2, $3, $4, $5, $6, $7, $8,
                  '/api/paintings/' || id::text || '/image', $9, $10
           FROM new_painting
           ON CONFLICT (title, artist_id) DO UPDATE
           SET year = EXCLUDED.year, surface = EXCLUDED.surface, medium = EXCLUDED.medium,
               category = EXCLUDED.category, style = EXCLUDED.style,
               description = EXCLUDED.description, ai_summary = NULL,
               image_url = '/api/paintings/' || paintings.id::text || '/image',
               dominant_colors = EXCLUDED.dominant_colors,
               popularity = EXCLUDED.popularity, updated_at = now()
           RETURNING id`,
          values,
        );
        paintingId = paintingResult.rows[0].id;
      }

      await savePaintingImage(client, paintingId, item.image);
    }

    await client.query(
      `DELETE FROM artists
       WHERE name = ANY($1::text[])
         AND NOT EXISTS (
           SELECT 1 FROM paintings WHERE paintings.artist_id = artists.id
         )`,
      [sampleArtists],
    );
    await client.query("COMMIT");
    console.log(`Seeded ${importedArtworks.length} CC0 paintings from the Cleveland Museum of Art.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error("Seed failed:", error.message);
  process.exitCode = 1;
});
