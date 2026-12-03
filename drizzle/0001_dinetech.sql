CREATE TABLE "restaurant_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"restaurant_id" integer NOT NULL,
	"slogan" text,
	"description" text,
	"adresse" text,
	"telephone" text,
	"whatsapp_dinetech" text,
	"accepte_cash" boolean DEFAULT true NOT NULL,
	"accepte_mobile_money" boolean DEFAULT true NOT NULL,
	"demo_active" boolean DEFAULT false NOT NULL,
	"demo_demarre_le" timestamp with time zone,
	"mis_a_jour_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "restaurant_settings_restaurant_id_unique" UNIQUE("restaurant_id")
);
--> statement-breakpoint
ALTER TABLE "commandes" ADD COLUMN "est_simulee" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "est_demo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurant_settings" ADD CONSTRAINT "restaurant_settings_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;