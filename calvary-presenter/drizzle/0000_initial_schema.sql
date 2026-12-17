CREATE TABLE `app_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `display_configurations` (
	`role` text PRIMARY KEY NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`display_id` integer,
	`display_fingerprint` text,
	`display_label` text,
	`fullscreen` integer DEFAULT true NOT NULL,
	`window_bounds` text,
	`options` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT "display_role_check" CHECK("display_configurations"."role" in ('audience', 'stage', 'livestream'))
);
--> statement-breakpoint
CREATE TABLE `media_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`file_path` text NOT NULL,
	`original_name` text NOT NULL,
	`mime_type` text NOT NULL,
	`byte_size` integer NOT NULL,
	`sha256` text NOT NULL,
	`width` integer,
	`height` integer,
	`duration_seconds` real,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `presentation_themes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`background_color` text DEFAULT '#101827' NOT NULL,
	`background_media_id` text,
	`text_color` text DEFAULT '#ffffff' NOT NULL,
	`font_family` text DEFAULT 'Inter' NOT NULL,
	`title_size` integer DEFAULT 96 NOT NULL,
	`subtitle_size` integer DEFAULT 48 NOT NULL,
	`text_align` text DEFAULT 'center' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`background_media_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `service_items` (
	`id` text PRIMARY KEY NOT NULL,
	`service_id` text NOT NULL,
	`position` integer NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`song_id` text,
	`theme_id` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`theme_id`) REFERENCES `presentation_themes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `service_items_order` ON `service_items` (`service_id`,`position`);--> statement-breakpoint
CREATE TABLE `services` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`scheduled_at` integer,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `slides` (
	`id` text PRIMARY KEY NOT NULL,
	`song_id` text,
	`service_item_id` text,
	`position` integer NOT NULL,
	`label` text,
	`title` text NOT NULL,
	`subtitle` text,
	`scripture_reference` text,
	`background_color` text DEFAULT '#101827' NOT NULL,
	`background_media_id` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`service_item_id`) REFERENCES `service_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`background_media_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "slides_single_owner" CHECK(("slides"."song_id" is not null and "slides"."service_item_id" is null) or ("slides"."song_id" is null and "slides"."service_item_id" is not null))
);
--> statement-breakpoint
CREATE INDEX `slides_song_order` ON `slides` (`song_id`,`position`);--> statement-breakpoint
CREATE INDEX `slides_item_order` ON `slides` (`service_item_id`,`position`);--> statement-breakpoint
CREATE TABLE `songs` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`author` text,
	`copyright` text,
	`ccli_number` text,
	`theme_id` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`theme_id`) REFERENCES `presentation_themes`(`id`) ON UPDATE no action ON DELETE set null
);
