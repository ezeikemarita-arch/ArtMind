export const shorthands = undefined;

export const up = (pgm) => {
  pgm.addColumn("users", {
    failed_login_attempts: { type: "integer", notNull: true, default: 0 },
    locked_until: { type: "timestamptz" },
  });

  pgm.createTable("password_reset_tokens", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    user_id: {
      type: "uuid",
      notNull: true,
      references: "users",
      onDelete: "CASCADE",
    },
    token_hash: { type: "char(64)", notNull: true, unique: true },
    expires_at: { type: "timestamptz", notNull: true },
    used_at: { type: "timestamptz" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("password_reset_tokens", "user_id");
};

export const down = (pgm) => {
  pgm.dropTable("password_reset_tokens");
  pgm.dropColumns("users", ["failed_login_attempts", "locked_until"]);
};
