export const shorthands = undefined;

export const up = (pgm) => {
  pgm.createIndex("events", "anon_id", { name: "events_anon_id_idx" });
};

export const down = (pgm) => {
  pgm.dropIndex("events", "anon_id", { name: "events_anon_id_idx" });
};
