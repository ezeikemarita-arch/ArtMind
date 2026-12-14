export const shorthands = undefined;

export const up = (pgm) => {
  pgm.sql(
    "CREATE INDEX views_user_painting_recent_idx ON views (user_id, painting_id, viewed_at DESC)",
  );
};

export const down = (pgm) => {
  pgm.sql("DROP INDEX views_user_painting_recent_idx");
};
