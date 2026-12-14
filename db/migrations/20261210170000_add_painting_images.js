export const shorthands = undefined;

export const up = (pgm) => {
  pgm.createTable("painting_images", {
    painting_id: {
      type: "uuid",
      primaryKey: true,
      references: "paintings",
      onDelete: "CASCADE",
    },
    image_data: { type: "bytea", notNull: true },
    content_type: { type: "varchar(30)", notNull: true },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.addConstraint("painting_images", "painting_images_content_type_check", {
    check: "content_type IN ('image/jpeg', 'image/png', 'image/webp')",
  });
  pgm.addConstraint("painting_images", "painting_images_size_check", {
    check: "octet_length(image_data) <= 5242880",
  });
};

export const down = (pgm) => {
  pgm.dropTable("painting_images");
};
