export const shorthands = undefined;

export const up = (pgm) => {
  pgm.createExtension("vector", { ifNotExists: true });

  pgm.createTable("users", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    name: { type: "varchar(120)", notNull: true },
    email: { type: "varchar(255)", notNull: true, unique: true },
    password_hash: { type: "text", notNull: true },
    role: { type: "varchar(20)", notNull: true, default: "user", check: "role IN ('user', 'admin')" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createTable("artists", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    name: { type: "varchar(160)", notNull: true, unique: true },
    bio: { type: "text" },
    era: { type: "varchar(100)" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createTable("paintings", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    title: { type: "varchar(200)", notNull: true },
    artist_id: {
      type: "uuid",
      references: "artists",
      onDelete: "SET NULL",
    },
    year: { type: "integer" },
    surface: { type: "varchar(80)" },
    medium: { type: "varchar(100)" },
    category: { type: "varchar(80)", notNull: true },
    secondary_categories: { type: "text[]", notNull: true, default: pgm.func("'{}'::text[]") },
    style: { type: "varchar(100)", notNull: true },
    description: { type: "text" },
    ai_summary: { type: "text" },
    image_url: { type: "text", notNull: true },
    dominant_colors: { type: "text[]", notNull: true, default: pgm.func("'{}'::text[]") },
    embedding: { type: "vector(384)" },
    popularity: { type: "integer", notNull: true, default: 0, check: "popularity >= 0" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.addConstraint("paintings", "paintings_title_artist_unique", {
    unique: ["title", "artist_id"],
  });

  pgm.createTable("tags", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    name: { type: "varchar(100)", notNull: true, unique: true },
    source: { type: "varchar(20)", notNull: true, default: "human", check: "source IN ('human', 'ai')" },
    confidence: { type: "numeric(5, 4)", check: "confidence IS NULL OR (confidence >= 0 AND confidence <= 1)" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createTable("painting_tags", {
    painting_id: {
      type: "uuid",
      notNull: true,
      references: "paintings",
      onDelete: "CASCADE",
    },
    tag_id: {
      type: "uuid",
      notNull: true,
      references: "tags",
      onDelete: "CASCADE",
    },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.addConstraint("painting_tags", "painting_tags_pkey", {
    primaryKey: ["painting_id", "tag_id"],
  });

  pgm.createTable("favorites", {
    user_id: {
      type: "uuid",
      notNull: true,
      references: "users",
      onDelete: "CASCADE",
    },
    painting_id: {
      type: "uuid",
      notNull: true,
      references: "paintings",
      onDelete: "CASCADE",
    },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.addConstraint("favorites", "favorites_pkey", {
    primaryKey: ["user_id", "painting_id"],
  });

  pgm.createTable("views", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    user_id: { type: "uuid", references: "users", onDelete: "SET NULL" },
    anon_id: { type: "varchar(100)" },
    painting_id: {
      type: "uuid",
      notNull: true,
      references: "paintings",
      onDelete: "CASCADE",
    },
    viewed_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    duration_seconds: { type: "integer", check: "duration_seconds IS NULL OR duration_seconds >= 0" },
  });
  pgm.addConstraint("views", "views_user_or_anon_check", {
    check: "user_id IS NOT NULL OR anon_id IS NOT NULL",
  });

  pgm.createTable("events", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    user_id: { type: "uuid", references: "users", onDelete: "SET NULL" },
    anon_id: { type: "varchar(100)" },
    event_type: { type: "varchar(80)", notNull: true },
    payload: { type: "jsonb", notNull: true, default: pgm.func("'{}'::jsonb") },
    occurred_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createTable("chat_sessions", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    user_id: { type: "uuid", references: "users", onDelete: "SET NULL" },
    anon_id: { type: "varchar(100)" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createTable("messages", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    session_id: {
      type: "uuid",
      notNull: true,
      references: "chat_sessions",
      onDelete: "CASCADE",
    },
    role: { type: "varchar(20)", notNull: true, check: "role IN ('user', 'assistant')" },
    content: { type: "text", notNull: true },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createTable("uploads", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    user_id: { type: "uuid", references: "users", onDelete: "SET NULL" },
    file_path: { type: "text", notNull: true },
    result: { type: "jsonb" },
    expires_at: { type: "timestamptz" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createTable("collections", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    title: { type: "varchar(160)", notNull: true },
    description: { type: "text" },
    rule: { type: "jsonb", notNull: true, default: pgm.func("'{}'::jsonb") },
    generated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    created_by: { type: "uuid", references: "users", onDelete: "SET NULL" },
  });

  pgm.createTable("collection_paintings", {
    collection_id: {
      type: "uuid",
      notNull: true,
      references: "collections",
      onDelete: "CASCADE",
    },
    painting_id: {
      type: "uuid",
      notNull: true,
      references: "paintings",
      onDelete: "CASCADE",
    },
    position: { type: "integer", notNull: true, default: 0 },
  });
  pgm.addConstraint("collection_paintings", "collection_paintings_pkey", {
    primaryKey: ["collection_id", "painting_id"],
  });

  pgm.createIndex("paintings", "category");
  pgm.createIndex("paintings", "style");
  pgm.createIndex("paintings", "popularity");
  pgm.createIndex("views", "painting_id");
  pgm.createIndex("events", "occurred_at");
  pgm.sql(
    "CREATE INDEX paintings_embedding_hnsw_idx ON paintings USING hnsw (embedding vector_cosine_ops)",
  );
};

export const down = (pgm) => {
  pgm.dropTable("collection_paintings");
  pgm.dropTable("collections");
  pgm.dropTable("uploads");
  pgm.dropTable("messages");
  pgm.dropTable("chat_sessions");
  pgm.dropTable("events");
  pgm.dropTable("views");
  pgm.dropTable("favorites");
  pgm.dropTable("painting_tags");
  pgm.dropTable("tags");
  pgm.dropTable("paintings");
  pgm.dropTable("artists");
  pgm.dropTable("users");
};
