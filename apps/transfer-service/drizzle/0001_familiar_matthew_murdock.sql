ALTER TABLE "transfers" ADD COLUMN "idempotency_key" varchar(100);--> statement-breakpoint
ALTER TABLE "transfers" ADD COLUMN "request_hash" varchar(64);--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_idempotency_key_unique" UNIQUE("idempotency_key");