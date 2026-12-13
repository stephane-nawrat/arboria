CREATE TABLE "collection_trees" (
	"collection_id" uuid NOT NULL,
	"tree_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "collection_trees_collection_id_tree_id_pk" PRIMARY KEY("collection_id","tree_id")
);
--> statement-breakpoint
CREATE TABLE "collections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "owners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "owners_tokenHash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "species" (
	"gbif_id" integer PRIMARY KEY NOT NULL,
	"scientific_name" text NOT NULL,
	"common_name" text,
	"genus" text NOT NULL,
	"family" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "trees_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"code" text GENERATED ALWAYS AS ('ARB-' || lpad(number::text, 4, '0')) STORED NOT NULL,
	"owner_id" uuid NOT NULL,
	"species_gbif_id" integer,
	"location" geometry(point, 4326) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trees_number_unique" UNIQUE("number"),
	CONSTRAINT "trees_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "identification_photos" (
	"identification_id" uuid NOT NULL,
	"photo_id" uuid NOT NULL,
	CONSTRAINT "identification_photos_identification_id_photo_id_pk" PRIMARY KEY("identification_id","photo_id")
);
--> statement-breakpoint
CREATE TABLE "identifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"source" text NOT NULL,
	"model_version" text NOT NULL,
	"top_species_gbif_id" integer,
	"top_score" real,
	"candidates" jsonb,
	"raw_response" jsonb,
	"duration_ms" integer NOT NULL,
	"status" text NOT NULL,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "identifications_source_check" CHECK (source in ('plantnet')),
	CONSTRAINT "identifications_status_check" CHECK (status in ('success', 'error')),
	CONSTRAINT "identifications_top_score_check" CHECK (top_score between 0 and 1),
	CONSTRAINT "identifications_duration_ms_check" CHECK (duration_ms >= 0)
);
--> statement-breakpoint
CREATE TABLE "photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"organ" text NOT NULL,
	"storage_path" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"size_bytes" integer NOT NULL,
	"sha256" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "photos_storagePath_unique" UNIQUE("storage_path"),
	CONSTRAINT "photos_organ_check" CHECK (organ in ('leaf', 'flower', 'fruit', 'bark')),
	CONSTRAINT "photos_dimensions_check" CHECK (width > 0 and height > 0 and size_bytes > 0)
);
--> statement-breakpoint
CREATE TABLE "visits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tree_id" uuid,
	"owner_id" uuid NOT NULL,
	"location" geometry(point, 4326) NOT NULL,
	"gps_accuracy" real NOT NULL,
	"decision" text,
	"confirmed_species_gbif_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "visits_gps_accuracy_check" CHECK (gps_accuracy >= 0),
	CONSTRAINT "visits_decision_check" CHECK (decision in ('accepted', 'corrected', 'unknown'))
);
--> statement-breakpoint
ALTER TABLE "collection_trees" ADD CONSTRAINT "collection_trees_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collection_trees" ADD CONSTRAINT "collection_trees_tree_id_trees_id_fk" FOREIGN KEY ("tree_id") REFERENCES "public"."trees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "collections_owner_id_owners_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trees" ADD CONSTRAINT "trees_owner_id_owners_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trees" ADD CONSTRAINT "trees_species_gbif_id_species_gbif_id_fk" FOREIGN KEY ("species_gbif_id") REFERENCES "public"."species"("gbif_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identification_photos" ADD CONSTRAINT "identification_photos_identification_id_identifications_id_fk" FOREIGN KEY ("identification_id") REFERENCES "public"."identifications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identification_photos" ADD CONSTRAINT "identification_photos_photo_id_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."photos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identifications" ADD CONSTRAINT "identifications_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identifications" ADD CONSTRAINT "identifications_top_species_gbif_id_species_gbif_id_fk" FOREIGN KEY ("top_species_gbif_id") REFERENCES "public"."species"("gbif_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_tree_id_trees_id_fk" FOREIGN KEY ("tree_id") REFERENCES "public"."trees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_owner_id_owners_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_confirmed_species_gbif_id_species_gbif_id_fk" FOREIGN KEY ("confirmed_species_gbif_id") REFERENCES "public"."species"("gbif_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "collection_trees_tree_id_idx" ON "collection_trees" USING btree ("tree_id");--> statement-breakpoint
CREATE INDEX "collections_owner_id_idx" ON "collections" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "trees_location_idx" ON "trees" USING gist ("location");--> statement-breakpoint
CREATE INDEX "trees_owner_id_idx" ON "trees" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "identification_photos_photo_id_idx" ON "identification_photos" USING btree ("photo_id");--> statement-breakpoint
CREATE INDEX "identifications_visit_id_idx" ON "identifications" USING btree ("visit_id");--> statement-breakpoint
CREATE INDEX "photos_visit_id_idx" ON "photos" USING btree ("visit_id");--> statement-breakpoint
CREATE INDEX "visits_tree_id_idx" ON "visits" USING btree ("tree_id");--> statement-breakpoint
CREATE INDEX "visits_owner_id_idx" ON "visits" USING btree ("owner_id");